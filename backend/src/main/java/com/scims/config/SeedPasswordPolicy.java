package com.scims.config;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Rules for the initial passwords supplied through the environment for seeded Sub Admin accounts.
 * Every account gets its own password; an account whose password breaks a rule is not created.
 * No framework dependencies, so it is trivially unit-testable.
 */
public final class SeedPasswordPolicy {
    public static final int MIN_LENGTH = 12;

    private SeedPasswordPolicy() {}

    /**
     * @param passwordByEmail configured initial password for each account email (blank = not configured)
     * @param adminPassword   the Super Admin seed password (may be blank)
     * @return email -> reason, for every configured account that must not be provisioned
     */
    public static Map<String, String> findProblems(Map<String, String> passwordByEmail, String adminPassword) {
        Map<String, Integer> uses = new LinkedHashMap<>();
        for (String pw : passwordByEmail.values()) {
            if (pw != null && !pw.isBlank()) uses.merge(pw, 1, Integer::sum);
        }
        Map<String, String> problems = new LinkedHashMap<>();
        for (Map.Entry<String, String> e : passwordByEmail.entrySet()) {
            String email = e.getKey();
            String pw = e.getValue();
            if (pw == null || pw.isBlank()) continue;
            String reason = null;
            if (pw.length() < MIN_LENGTH) {
                reason = "password is shorter than " + MIN_LENGTH + " characters";
            } else if (uses.get(pw) > 1) {
                reason = "the same password is configured for more than one account";
            } else if (adminPassword != null && !adminPassword.isBlank() && pw.equals(adminPassword)) {
                reason = "password is the same as the Super Admin seed password";
            } else if (containsAccountName(pw, email)) {
                reason = "password contains the account's own email name";
            }
            if (reason != null) problems.put(email, reason);
        }
        return problems;
    }

    private static boolean containsAccountName(String password, String email) {
        int at = email.indexOf('@');
        String local = (at > 0 ? email.substring(0, at) : email).toLowerCase();
        return local.length() >= 4 && password.toLowerCase().contains(local);
    }
}
