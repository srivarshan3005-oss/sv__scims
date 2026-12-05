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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private static final String LEGACY_ADMIN_EMAIL = "admin@scims.com";

    @Value("${scims.seed.admin.email:}")
    private String adminEmail;

    @Value("${scims.seed.admin.password:}")
    private String adminPassword;

    @Value("${scims.seed.sub-admin.password:}")
    private String subAdminPassword;

    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        Role adminRole = ensureRole("ROLE_ADMIN");
        Role subAdminRole = ensureRole("ROLE_SUB_ADMIN");
        ensureRole("ROLE_CITIZEN");

        ensureSuperAdmin(adminRole);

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
        String email = normalized(adminEmail);
        String password = normalized(adminPassword);
        if (email.isEmpty() || password.isEmpty()) {
            return;
        }
        requireStrongPassword(password, "SCIMS_SEED_ADMIN_PASSWORD");

        if (userRepository.findByEmail(email).isPresent()) {
            return;
        }

        userRepository.findByEmail(LEGACY_ADMIN_EMAIL).ifPresentOrElse(existing -> {
            existing.setEmail(email);
            existing.setPassword(passwordEncoder.encode(password));
            existing.setIsActive(true);
            existing.setRole(adminRole);
            userRepository.save(existing);
        }, () -> {
            User admin = User.builder()
                    .fullName("System Admin")
                    .email(email)
                    .password(passwordEncoder.encode(password))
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

        String password = normalized(subAdminPassword);
        if (password.isEmpty()) {
            return;
        }
        requireStrongPassword(password, "SCIMS_SEED_SUB_ADMIN_PASSWORD");

        if (userRepository.findByEmail(subAdminEmail).isEmpty()) {
            userRepository.save(User.builder()
                    .fullName(subAdminName)
                    .email(subAdminEmail)
                    .password(passwordEncoder.encode(password))
                    .isActive(true)
                    .role(subAdminRole)
                    .department(department)
                    .build());
        }
    }

    private String normalized(String value) {
        return value == null ? "" : value.trim();
    }

    private void requireStrongPassword(String password, String variableName) {
        if (password.length() < 12) {
            throw new IllegalStateException(variableName
                    + " must contain at least 12 characters when configured.");
        }
    }
}
