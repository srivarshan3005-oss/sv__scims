package com.scims.service;

import com.scims.util.FixedWindowLimiter;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class FailedLoginLimiterTest {
    @Test void blocksAfterLimitWithoutCountingChecks() {
        long[] now = {0};
        FixedWindowLimiter l = new FixedWindowLimiter(900_000, () -> now[0]);
        assertFalse(l.isBlocked("acct:a", 3));
        for (int i = 0; i < 3; i++) { assertFalse(l.isBlocked("acct:a", 3)); l.tryAcquire("acct:a", Integer.MAX_VALUE); }
        assertTrue(l.isBlocked("acct:a", 3));
        assertTrue(l.isBlocked("acct:a", 3));            // peeking never consumes
        assertFalse(l.isBlocked("acct:b", 3));           // other accounts unaffected
        now[0] = 900_001;
        assertFalse(l.isBlocked("acct:a", 3));           // window expired
    }
    @Test void successResetsTheCounter() {
        FixedWindowLimiter l = new FixedWindowLimiter(900_000);
        for (int i = 0; i < 5; i++) l.tryAcquire("acct:a", Integer.MAX_VALUE);
        assertTrue(l.isBlocked("acct:a", 5));
        l.reset("acct:a");
        assertFalse(l.isBlocked("acct:a", 5));
    }
}
