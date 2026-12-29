package com.scims.util;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Password rules enforced on registration (mirrored by the frontend for instant feedback). */
public final class PasswordPolicy {
    private PasswordPolicy() {}
    public static final int MIN_LENGTH = 10;
    public static final int MAX_LENGTH = 64;
    /** BCrypt silently ignores bytes beyond 72, so longer inputs must be refused rather than truncated. */
    public static final int MAX_BYTES = 72;

    private static final Set<String> COMMON = Set.of(
            "password", "password1", "password12", "password123", "password1234", "passw0rd123", "welcome123", "welcome1234",
            "admin12345", "administrator1", "qwerty12345", "qwertyuiop1", "letmein1234", "iloveyou123", "abc1234567",
            "123456789a", "1234567890", "12345678910", "changeme123", "scims123456", "scims@12345", "india123456", "chennai1234",
            "coimbatore1", "tamilnadu123", "monkey12345", "dragon12345", "football123", "baseball123", "sunshine123");

    /** @return empty list when the password is acceptable, otherwise machine-readable violation codes. */
    public static List<String> violations(String password, String email, String fullName) {
        List<String> v = new ArrayList<>();
        if (password == null || password.isEmpty()) { v.add("REQUIRED"); return v; }
        if (password.length() < MIN_LENGTH) v.add("TOO_SHORT");
        if (password.length() > MAX_LENGTH || password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) v.add("TOO_LONG");
        if (password.chars().noneMatch(Character::isUpperCase)) v.add("NO_UPPER");
        if (password.chars().noneMatch(Character::isLowerCase)) v.add("NO_LOWER");
        if (password.chars().noneMatch(Character::isDigit)) v.add("NO_DIGIT");
        String lower = password.toLowerCase(Locale.ROOT);
        if (COMMON.contains(lower) || lower.chars().distinct().count() < 5) v.add("TOO_COMMON");
        if (email != null) {
            String local = email.contains("@") ? email.substring(0, email.indexOf('@')) : email;
            if (local.length() >= 4 && lower.contains(local.toLowerCase(Locale.ROOT))) v.add("CONTAINS_EMAIL");
        }
        return v;
    }

    public static String describe(List<String> violations) {
        if (violations.isEmpty()) return "";
        List<String> parts = new ArrayList<>();
        for (String c : violations) {
            switch (c) {
                case "REQUIRED" -> parts.add("a password is required");
                case "TOO_SHORT" -> parts.add("at least " + MIN_LENGTH + " characters");
                case "TOO_LONG" -> parts.add("at most " + MAX_LENGTH + " characters (and 72 bytes)");
                case "NO_UPPER" -> parts.add("an uppercase letter");
                case "NO_LOWER" -> parts.add("a lowercase letter");
                case "NO_DIGIT" -> parts.add("a digit");
                case "TOO_COMMON" -> parts.add("not a common or repetitive password");
                case "CONTAINS_EMAIL" -> parts.add("must not contain your email name");
                default -> { }
            }
        }
        return "Password needs: " + String.join(", ", parts);
    }
}
