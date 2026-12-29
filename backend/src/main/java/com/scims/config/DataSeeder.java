package com.scims.config;

import com.scims.entity.Category;
import com.scims.entity.Department;
import com.scims.entity.Role;
import com.scims.entity.User;
import com.scims.repository.CategoryRepository;
import com.scims.repository.DepartmentRepository;
import com.scims.repository.RoleRepository;
import com.scims.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Seeds roles, departments and (when credentials are supplied via environment) accounts.
 * Guarantees the app is usable on first run, even if nobody ran
 * sql/schema.sql by hand (spring.sql.init.mode=never means Spring Boot
 * itself will NOT run db/data.sql automatically).
 *
 * Runs on every startup and is idempotent:
 *  - creates the 3 roles if missing
 *  - creates the Super Admin only when SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are set
 *  - creates 5 departments + matching categories
 *  - creates a department Sub Admin only when that account's own SEED_SUBADMIN_<KEY>_PASSWORD is set
 *    and valid (see SeedPasswordPolicy); there is no shared Sub Admin password
 */
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    // Credentials come from the environment, never from source control.
    // SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD create the Super Admin on first run.
    // Each Sub Admin has its own variable (SEED_SUBADMIN_ROADS_PASSWORD, ..._DRAINAGE_..., etc.).
    // When a password variable is unset or invalid, that account is NOT created.
    @Value("${app.seed.admin-email:}")       private String adminEmail;
    @Value("${app.seed.admin-password:}")    private String adminPassword;

    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;

    @Override
    @Transactional
    public void run(String... args) {
        Role adminRole    = ensureRole("ROLE_ADMIN");
        Role subAdminRole  = ensureRole("ROLE_SUB_ADMIN");
        ensureRole("ROLE_CITIZEN");

        if (adminEmail.isBlank() || adminPassword.isBlank()) {
            org.slf4j.LoggerFactory.getLogger(DataSeeder.class)
                .warn("SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set: Super Admin was not seeded.");
        } else {
            ensureSuperAdmin(adminRole);
        }

        // 5 department + category pairs, one Sub Admin each, each with its own environment-supplied password.
        var log = org.slf4j.LoggerFactory.getLogger(DataSeeder.class);
        if (!environment.getProperty("SEED_SUBADMIN_PASSWORD", "").isBlank()) {
            log.warn("SEED_SUBADMIN_PASSWORD is no longer used. Set one SEED_SUBADMIN_<KEY>_PASSWORD per account (see .env.example).");
        }
        Map<String, String> passwords = new LinkedHashMap<>();
        for (SubAdminSeed seed : SUB_ADMINS) {
            passwords.put(seed.email(), environment.getProperty("app.seed.subadmin-passwords." + seed.key(), ""));
        }
        Map<String, String> problems = SeedPasswordPolicy.findProblems(passwords, adminPassword);

        for (SubAdminSeed seed : SUB_ADMINS) {
            String password = passwords.get(seed.email());
            String problem = problems.get(seed.email());
            if (problem != null) {
                log.error("Sub Admin {} was not created: {}.", seed.email(), problem);
                password = "";
            } else if (password.isBlank() && userRepository.findByEmail(seed.email()).isEmpty()) {
                log.warn("Sub Admin {} was not created: SEED_SUBADMIN_{}_PASSWORD is not set.", seed.email(), seed.key().toUpperCase());
            }
            seedDeptCategoryAndSubAdmin(seed, password, subAdminRole);
        }
    }

    private record SubAdminSeed(String key, String deptName, String deptDesc, String categoryName,
                                String categoryDesc, String name, String email) {}

    private static final List<SubAdminSeed> SUB_ADMINS = List.of(
            new SubAdminSeed("roads", "Roads Department", "Road surfaces, potholes, road-related infrastructure",
                    "Road Damage", "Potholes, cracks, broken road surfaces", "Road Sub Admin", "road.admin@scims.com"),
            new SubAdminSeed("drainage", "Sanitation Department", "Garbage collection, illegal dumping, drainage",
                    "Drainage", "Blocked drains, flooding, sewage overflow", "Drainage Sub Admin", "drainage.admin@scims.com"),
            new SubAdminSeed("waterleakage", "Water Department", "Water supply, leakage, pipe bursts",
                    "Water Leakage", "Pipe bursts, water wastage, leaking mains", "Water Leakage Sub Admin", "waterleakage.admin@scims.com"),
            new SubAdminSeed("streetlight", "Electricity Department", "Streetlights and public electrical infrastructure",
                    "Streetlight", "Non-functional or damaged street lights", "Streetlight Sub Admin", "streetlight.admin@scims.com"),
            new SubAdminSeed("publicsafety", "Public Safety Department", "General public safety and miscellaneous issues",
                    "Public Safety", "Hazardous conditions, safety concerns in public areas", "Public Safety Sub Admin", "publicsafety.admin@scims.com"));

    private Role ensureRole(String name) {
        return roleRepository.findByName(name)
                .orElseGet(() -> roleRepository.save(Role.builder().name(name).build()));
    }

    private void ensureSuperAdmin(Role adminRole) {
        if (userRepository.findByEmail(adminEmail).isPresent()) {
            return;
        }
        userRepository.save(User.builder()
                .fullName("System Admin")
                .email(adminEmail)
                .password(passwordEncoder.encode(adminPassword))
                .isActive(true)
                .role(adminRole)
                .build());
    }

    private void seedDeptCategoryAndSubAdmin(SubAdminSeed seed, String initialPassword, Role subAdminRole) {
        Department department = departmentRepository.findByName(seed.deptName())
                .orElseGet(() -> departmentRepository.save(Department.builder()
                        .name(seed.deptName())
                        .description(seed.deptDesc())
                        .isActive(true)
                        .build()));

        if (!categoryRepository.existsByName(seed.categoryName())) {
            categoryRepository.save(Category.builder()
                    .name(seed.categoryName())
                    .description(seed.categoryDesc())
                    .isActive(true)
                    .department(department)
                    .build());
        }

        if (!initialPassword.isBlank() && userRepository.findByEmail(seed.email()).isEmpty()) {
            userRepository.save(User.builder()
                    .fullName(seed.name())
                    .email(seed.email())
                    .password(passwordEncoder.encode(initialPassword))
                    .phone("9000002000")
                    .address(seed.deptName() + " Office")
                    .isActive(true)
                    .role(subAdminRole)
                    .department(department)
                    .build());
        }
    }
}
