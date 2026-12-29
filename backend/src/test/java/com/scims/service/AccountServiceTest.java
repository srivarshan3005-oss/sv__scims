package com.scims.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;

class AccountServiceTest {
    @Test void deviceLabelFromUserAgent() {
        assertEquals("Chrome on Windows", AccountService.describeDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36"));
        assertEquals("Edge on Windows", AccountService.describeDevice("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36 Edg/120"));
        assertEquals("Safari on iOS", AccountService.describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit Safari/604.1"));
        assertEquals("Unknown device", AccountService.describeDevice(null));
    }
}
