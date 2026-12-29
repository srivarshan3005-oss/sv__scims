package com.scims.config;

import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SeedPasswordPolicyTest {

    private static Map<String, String> accounts(String... emailPasswordPairs) {
        Map<String, String> m = new LinkedHashMap<>();
        for (int i = 0; i < emailPasswordPairs.length; i += 2) m.put(emailPasswordPairs[i], emailPasswordPairs[i + 1]);
        return m;
    }

    @Test void distinctStrongPasswordsHaveNoProblems() {
        Map<String, String> in = accounts("a@scims.com", "Alpha-Passw0rd-1", "b@scims.com", "Bravo-Passw0rd-2");
        assertTrue(SeedPasswordPolicy.findProblems(in, "Admin-Passw0rd-9").isEmpty());
    }

    @Test void unconfiguredAccountsAreNotReportedAsProblems() {
        assertTrue(SeedPasswordPolicy.findProblems(accounts("a@scims.com", "", "b@scims.com", null), "").isEmpty());
    }

    @Test void sharedPasswordRejectsEveryAccountUsingIt() {
        Map<String, String> in = accounts("a@scims.com", "Same-Passw0rd-1", "b@scims.com", "Same-Passw0rd-1", "c@scims.com", "Other-Passw0rd-3");
        Map<String, String> problems = SeedPasswordPolicy.findProblems(in, "");
        assertEquals(2, problems.size());
        assertTrue(problems.containsKey("a@scims.com"));
        assertTrue(problems.containsKey("b@scims.com"));
        assertFalse(problems.containsKey("c@scims.com"));
    }

    @Test void shortPasswordIsRejected() {
        assertTrue(SeedPasswordPolicy.findProblems(accounts("a@scims.com", "short-pw-1"), "").containsKey("a@scims.com"));
    }

    @Test void passwordEqualToSuperAdminPasswordIsRejected() {
        Map<String, String> problems = SeedPasswordPolicy.findProblems(accounts("a@scims.com", "Admin-Passw0rd-9"), "Admin-Passw0rd-9");
        assertTrue(problems.containsKey("a@scims.com"));
    }

    @Test void passwordContainingAccountNameIsRejected() {
        Map<String, String> problems = SeedPasswordPolicy.findProblems(accounts("road.admin@scims.com", "My-Road.Admin-2026"), "");
        assertTrue(problems.containsKey("road.admin@scims.com"));
    }
}
