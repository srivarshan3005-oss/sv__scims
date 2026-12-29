package com.scims.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AuditSanitizeTest {
    @Test void redactsSecretsAndTruncates() {
        String out = AuditService.sanitize("login password=Hunter2 token: abc.def.ghi ok");
        assertFalse(out.contains("Hunter2")); assertFalse(out.contains("abc.def.ghi")); assertTrue(out.contains("[REDACTED]"));
        assertTrue(AuditService.sanitize("x".repeat(5000)).length() <= 2001);
        assertNull(AuditService.sanitize(null));
    }
}
