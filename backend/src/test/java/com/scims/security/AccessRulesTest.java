package com.scims.security;

import com.scims.controller.EvidenceController;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AccessRulesTest {
    @Test void evidenceVisibilityFollowsRoleOwnershipAndDepartment() {
        // citizen: only own complaints
        assertTrue(EvidenceController.canViewComplaint("ROLE_CITIZEN", 5L, null, 5L, 1L));
        assertFalse(EvidenceController.canViewComplaint("ROLE_CITIZEN", 6L, null, 5L, 1L));
        // sub admin: own department only (department isolation / IDOR)
        assertTrue(EvidenceController.canViewComplaint("ROLE_SUB_ADMIN", 9L, 1L, 5L, 1L));
        assertFalse(EvidenceController.canViewComplaint("ROLE_SUB_ADMIN", 9L, 2L, 5L, 1L));
        assertFalse(EvidenceController.canViewComplaint("ROLE_SUB_ADMIN", 9L, null, 5L, 1L));
        // admin: everything; unknown roles: nothing
        assertTrue(EvidenceController.canViewComplaint("ROLE_ADMIN", 1L, null, 5L, 1L));
        assertFalse(EvidenceController.canViewComplaint("ROLE_OTHER", 1L, 1L, 1L, 1L));
    }
}
