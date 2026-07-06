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
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Guarantees the app is usable on first run, even if nobody ran
 * sql/schema.sql by hand (spring.sql.init.mode=never means Spring Boot
 * itself will NOT run db/data.sql automatically).
 *
 * This runs on every startup and is fully idempotent:
 *  - creates the 3 roles if missing
 *  - creates the Super Admin (or migrates it to a new email/password if
 *    the credentials below are changed — this is the supported way to
 *    rotate the Super Admin login, since the password must be hashed
 *    with the live PasswordEncoder bean, not hand-typed into SQL)
 *  - creates up to 5 departments + 5 matching categories
 *  - creates one Sub Admin per department (5 total)
 *
 * IMPORTANT: change ADMIN_EMAIL / ADMIN_PASSWORD below to rotate the
 * Super Admin login. On the next backend restart the existing admin
 * row (found by its old email) is updated in place; if no admin row
 * exists yet, a fresh one is created.
 */
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    // ── Super Admin credentials ─────────────────────────────────────────
    private static final String ADMIN_EMAIL    = "Admin123@gmail.com";
    private static final String ADMIN_PASSWORD = "Admin@123@123";
    private static final String ADMIN_FALLBACK_OLD_EMAIL = "admin@scims.com";

    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        Role adminRole    = ensureRole("ROLE_ADMIN");
        Role subAdminRole  = ensureRole("ROLE_SUB_ADMIN");
        ensureRole("ROLE_CITIZEN");

        ensureSuperAdmin(adminRole);

        // 5 department + category pairs, one Sub Admin each.
        seedDeptCategoryAndSubAdmin("Roads Department",
                "Road surfaces, potholes, road-related infrastructure",
                "Road Damage", "Potholes, cracks, broken road surfaces",
                "Road Sub Admin", "road.admin@scims.com", subAdminRole);

        seedDeptCategoryAndSubAdmin("Sanitation Department",
                "Garbage collection, illegal dumping, drainage",
                "Drainage", "Blocked drains, flooding, sewage overflow",
                "Drainage Sub Admin", "drainage.admin@scims.com", subAdminRole);

        seedDeptCategoryAndSubAdmin("Water Department",
                "Water supply, leakage, pipe bursts",
                "Water Leakage", "Pipe bursts, water wastage, leaking mains",
                "Water Leakage Sub Admin", "waterleakage.admin@scims.com", subAdminRole);

        seedDeptCategoryAndSubAdmin("Electricity Department",
                "Streetlights and public electrical infrastructure",
                "Streetlight", "Non-functional or damaged street lights",
                "Streetlight Sub Admin", "streetlight.admin@scims.com", subAdminRole);

        seedDeptCategoryAndSubAdmin("Public Safety Department",
                "General public safety and miscellaneous issues",
                "Public Safety", "Hazardous conditions, safety concerns in public areas",
                "Public Safety Sub Admin", "publicsafety.admin@scims.com", subAdminRole);
    }

    private Role ensureRole(String name) {
        return roleRepository.findByName(name)
                .orElseGet(() -> roleRepository.save(Role.builder().name(name).build()));
    }

    private void ensureSuperAdmin(Role adminRole) {
        // Already on the desired email? Nothing to do.
        if (userRepository.findByEmail(ADMIN_EMAIL).isPresent()) {
            return;
        }
        // Migrate the legacy demo admin row in place, if present.
        userRepository.findByEmail(ADMIN_FALLBACK_OLD_EMAIL).ifPresentOrElse(existing -> {
            existing.setEmail(ADMIN_EMAIL);
            existing.setPassword(passwordEncoder.encode(ADMIN_PASSWORD));
            existing.setIsActive(true);
            userRepository.save(existing);
        }, () -> {
            User admin = User.builder()
                    .fullName("System Admin")
                    .email(ADMIN_EMAIL)
                    .password(passwordEncoder.encode(ADMIN_PASSWORD))
                    .phone("9000000001")
                    .address("City Hall, Main Street")
                    .isActive(true)
                    .role(adminRole)
                    .build();
            userRepository.save(admin);
        });
    }

    private void seedDeptCategoryAndSubAdmin(String deptName, String deptDesc,
                                              String categoryName, String categoryDesc,
                                              String subAdminName, String subAdminEmail,
                                              Role subAdminRole) {
        Department department = departmentRepository.findByName(deptName)
                .orElseGet(() -> departmentRepository.save(Department.builder()
                        .name(deptName)
                        .description(deptDesc)
                        .isActive(true)
                        .build()));

        if (!categoryRepository.existsByName(categoryName)) {
            categoryRepository.save(Category.builder()
                    .name(categoryName)
                    .description(categoryDesc)
                    .isActive(true)
                    .department(department)
                    .build());
        }

        if (userRepository.findByEmail(subAdminEmail).isEmpty()) {
            userRepository.save(User.builder()
                    .fullName(subAdminName)
                    .email(subAdminEmail)
                    .password(passwordEncoder.encode("SubAdmin@123"))
                    .phone("9000002000")
                    .address(deptName + " Office")
                    .isActive(true)
                    .role(subAdminRole)
                    .department(department)
                    .build());
        }
    }
}
