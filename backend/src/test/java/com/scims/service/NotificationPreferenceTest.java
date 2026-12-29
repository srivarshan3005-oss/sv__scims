package com.scims.service;

import com.scims.entity.UserPreference;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class NotificationPreferenceTest {
    @Test void categorySwitchesApply() {
        UserPreference p = new UserPreference();
        p.setNotifyAssign(false);
        assertFalse(NotificationService.allowed(p, NotificationService.ASSIGNED));
        assertTrue(NotificationService.allowed(p, NotificationService.STATUS));
        p.setNotifyStatus(false); p.setNotifyEscalate(false);
        assertFalse(NotificationService.allowed(p, NotificationService.RESOLVED));
        assertFalse(NotificationService.allowed(p, NotificationService.SLA_WARNING));
        assertTrue(NotificationService.allowed(p, "SOMETHING_ELSE"));
    }
}
