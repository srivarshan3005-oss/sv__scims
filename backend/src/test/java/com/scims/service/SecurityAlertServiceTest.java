package com.scims.service;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class SecurityAlertServiceTest {
    private static Object[] row(String email, String action, long n) { return new Object[]{email, action, n}; }

    @Test void belowThresholdRaisesNothing() {
        assertTrue(SecurityAlertService.evaluate(List.<Object[]>of(row("a@x.com", "LOGIN_FAILED", 4)), 5, 15).isEmpty());
    }

    @Test void differentActionsOnOneAccountAreAdded() {
        List<SecurityAlertService.Finding> f = SecurityAlertService.evaluate(
                List.<Object[]>of(row("a@x.com", "LOGIN_FAILED", 3), row("a@x.com", "LOGIN_WRONG_PORTAL", 2), row("b@x.com", "LOGIN_FAILED", 1)), 5, 15);
        assertEquals(1, f.size());
        assertEquals("acct:a@x.com", f.get(0).key());
        assertTrue(f.get(0).message().contains("5"));
    }

    @Test void unknownAccountsAreGroupedTogether() {
        List<Object[]> rows = new ArrayList<>();
        rows.add(row(null, "LOGIN_FAILED", 6));
        assertEquals(1, SecurityAlertService.evaluate(rows, 5, 15).size());
    }
}

