package com.scims.security;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.*;

class RateLimitFilterTest {
    private MockHttpServletResponse hit(RateLimitFilter f, String method, String path, String ip) throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest(method, path);
        req.setServletPath(path); req.setRemoteAddr(ip);
        MockHttpServletResponse res = new MockHttpServletResponse();
        f.doFilter(req, res, new MockFilterChain());
        return res;
    }

    @Test void loginIsLimitedPerIpWithRetryAfterAndSafeBody() throws Exception {
        RateLimitFilter f = new RateLimitFilter(true, 3, 5, 60);
        for (int i = 0; i < 3; i++) assertEquals(200, hit(f, "POST", "/auth/login", "1.1.1.1").getStatus());
        MockHttpServletResponse blocked = hit(f, "POST", "/auth/login", "1.1.1.1");
        assertEquals(429, blocked.getStatus());
        assertNotNull(blocked.getHeader("Retry-After"));
        assertFalse(blocked.getContentAsString().contains("Exception"));
        assertEquals(200, hit(f, "POST", "/auth/login", "2.2.2.2").getStatus());   // other clients unaffected
    }

    @Test void publicReadsAreLimitedButAuthenticatedReadsAreNot() throws Exception {
        RateLimitFilter f = new RateLimitFilter(true, 10, 5, 60, 2);
        assertEquals(200, hit(f, "GET", "/public/area-summary", "5.5.5.5").getStatus());
        assertEquals(200, hit(f, "GET", "/public/area-summary", "5.5.5.5").getStatus());
        assertEquals(429, hit(f, "GET", "/public/area-summary", "5.5.5.5").getStatus());
        assertEquals(200, hit(f, "GET", "/public/area-summary", "6.6.6.6").getStatus());
        assertEquals(200, hit(f, "GET", "/citizen/complaints", "5.5.5.5").getStatus());
    }

    @Test void readsAreNeverLimitedAndDisabledFlagWorks() throws Exception {
        RateLimitFilter f = new RateLimitFilter(true, 1, 1, 1);
        for (int i = 0; i < 20; i++) assertEquals(200, hit(f, "GET", "/citizen/complaints", "3.3.3.3").getStatus());
        RateLimitFilter off = new RateLimitFilter(false, 1, 1, 1);
        for (int i = 0; i < 5; i++) assertEquals(200, hit(off, "POST", "/auth/login", "4.4.4.4").getStatus());
    }
}
