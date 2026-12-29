package com.scims.config;

import com.scims.entity.Category;
import com.scims.entity.Department;
import com.scims.entity.Role;
import com.scims.entity.User;
import com.scims.repository.CategoryRepository;
import com.scims.repository.DepartmentRepository;
import com.scims.repository.RoleRepository;
import com.scims.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Sub Admin provisioning: one password per account, never a shared one. */
class DataSeederTest {
    private final RoleRepository roles = mock(RoleRepository.class);
    private final DepartmentRepository departments = mock(DepartmentRepository.class);
    private final CategoryRepository categories = mock(CategoryRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final MockEnvironment env = new MockEnvironment();

    @BeforeEach void stubRepositories() {
        when(roles.findByName(any())).thenReturn(Optional.empty());
        when(roles.save(any(Role.class))).thenAnswer(i -> i.getArgument(0));
        when(departments.findByName(any())).thenReturn(Optional.empty());
        when(departments.save(any(Department.class))).thenAnswer(i -> i.getArgument(0));
        when(categories.existsByName(any())).thenReturn(false);
        when(users.findByEmail(any())).thenReturn(Optional.empty());
        when(users.save(any(User.class))).thenAnswer(i -> i.getArgument(0));
        when(encoder.encode(any())).thenAnswer(i -> "hash(" + i.getArgument(0) + ")");
    }

    private List<User> runSeeder() {
        DataSeeder seeder = new DataSeeder(roles, departments, categories, users, encoder, env);
        ReflectionTestUtils.setField(seeder, "adminEmail", "");
        ReflectionTestUtils.setField(seeder, "adminPassword", "");
        seeder.run();
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(users, atLeast(0)).save(saved.capture());
        return saved.getAllValues();
    }

    private void setAllFive(String roads, String drainage, String water, String light, String safety) {
        env.setProperty("app.seed.subadmin-passwords.roads", roads);
        env.setProperty("app.seed.subadmin-passwords.drainage", drainage);
        env.setProperty("app.seed.subadmin-passwords.waterleakage", water);
        env.setProperty("app.seed.subadmin-passwords.streetlight", light);
        env.setProperty("app.seed.subadmin-passwords.publicsafety", safety);
    }

    @Test void createsFiveSubAdminsEachWithItsOwnPassword() {
        setAllFive("Roads-Secret-0001", "Drain-Secret-0002", "Water-Secret-0003", "Light-Secret-0004", "Safety-Secret-0005");
        List<User> created = runSeeder();
        assertEquals(5, created.size());
        Set<String> hashes = created.stream().map(User::getPassword).collect(Collectors.toSet());
        assertEquals(5, hashes.size(), "every Sub Admin must have a different password");
    }

    @Test void refusesToCreateAccountsThatShareAPassword() {
        setAllFive("Shared-Secret-0001", "Shared-Secret-0001", "Water-Secret-0003", "Light-Secret-0004", "Safety-Secret-0005");
        List<User> created = runSeeder();
        assertEquals(3, created.size());
        assertTrue(created.stream().noneMatch(u -> u.getEmail().equals("road.admin@scims.com")));
        assertTrue(created.stream().noneMatch(u -> u.getEmail().equals("drainage.admin@scims.com")));
    }

    @Test void createsNoSubAdminsWhenNoPasswordsAreConfigured() {
        assertTrue(runSeeder().isEmpty());
        verify(departments, times(5)).save(any(Department.class));   // departments + categories are still seeded
        verify(categories, times(5)).save(any(Category.class));
    }

    @Test void legacySharedPasswordVariableCreatesNothing() {
        env.setProperty("SEED_SUBADMIN_PASSWORD", "Legacy-Shared-Pass-1");
        assertTrue(runSeeder().isEmpty());
    }
}
