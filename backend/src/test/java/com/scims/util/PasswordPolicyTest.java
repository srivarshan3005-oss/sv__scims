package com.scims.util;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PasswordPolicyTest {
    @Test void acceptsStrongPassword() {
        assertTrue(PasswordPolicy.violations("Sunrise-Ridge-42", "asha@example.com", "Asha K").isEmpty());
    }
    @Test void rejectsShortMissingClassesAndCommon() {
        assertTrue(PasswordPolicy.violations("Ab1", null, null).contains("TOO_SHORT"));
        assertTrue(PasswordPolicy.violations("alllowercase12", null, null).contains("NO_UPPER"));
        assertTrue(PasswordPolicy.violations("ALLUPPERCASE12", null, null).contains("NO_LOWER"));
        assertTrue(PasswordPolicy.violations("NoDigitsHereAtAll", null, null).contains("NO_DIGIT"));
        assertTrue(PasswordPolicy.violations("Password123", null, null).contains("TOO_COMMON"));
        assertTrue(PasswordPolicy.violations("Aaaaaaaaa1", null, null).contains("TOO_COMMON"));
        assertEquals(List.of("REQUIRED"), PasswordPolicy.violations("", null, null));
    }
    @Test void rejectsPasswordsContainingEmailNameAndOverlongInput() {
        assertTrue(PasswordPolicy.violations("Meenakshi-2026-x", "meenakshi@example.com", null).contains("CONTAINS_EMAIL"));
        assertTrue(PasswordPolicy.violations("Aa1" + "x".repeat(70), null, null).contains("TOO_LONG"));
        // 30 Tamil letters = 90 UTF-8 bytes: within 64 characters but over BCrypt's 72-byte limit
        assertTrue(PasswordPolicy.violations("Aa1" + "த".repeat(30), null, null).contains("TOO_LONG"));
    }
    @Test void describeListsEveryProblem() {
        String d = PasswordPolicy.describe(PasswordPolicy.violations("abc", null, null));
        assertTrue(d.contains("at least 10"));
        assertTrue(d.contains("uppercase"));
        assertEquals("", PasswordPolicy.describe(List.of()));
    }
}
