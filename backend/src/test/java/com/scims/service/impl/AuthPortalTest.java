package com.scims.service.impl;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AuthPortalTest {
    @Test void portalMustMatchTheAccountRole() {
        assertTrue(AuthServiceImpl.portalMatches("CITIZEN", "ROLE_CITIZEN"));
        assertTrue(AuthServiceImpl.portalMatches("admin", "ROLE_ADMIN"));
        assertTrue(AuthServiceImpl.portalMatches("SUB_ADMIN", "ROLE_SUB_ADMIN"));
        assertFalse(AuthServiceImpl.portalMatches("ADMIN", "ROLE_SUB_ADMIN"));
        assertFalse(AuthServiceImpl.portalMatches("CITIZEN", "ROLE_ADMIN"));
        assertFalse(AuthServiceImpl.portalMatches("SOMETHING", "ROLE_ADMIN"));
    }
}
