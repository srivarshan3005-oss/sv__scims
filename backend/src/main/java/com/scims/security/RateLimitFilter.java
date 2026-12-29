package com.scims.security;

import com.scims.util.FixedWindowLimiter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/** Per-IP fixed-window limits on authentication and write endpoints. Limits are configurable (app.ratelimit.*). */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class RateLimitFilter extends OncePerRequestFilter {
    private final FixedWindowLimiter limiter = new FixedWindowLimiter(60_000);
    private final boolean enabled;
    private final int loginLimit, registerLimit, writeLimit, publicLimit;

    public RateLimitFilter(boolean enabled, int loginLimit, int registerLimit, int writeLimit) {
        this(enabled, loginLimit, registerLimit, writeLimit, 60);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public RateLimitFilter(@Value("${app.ratelimit.enabled:true}") boolean enabled,
                           @Value("${app.ratelimit.login-per-minute:10}") int loginLimit,
                           @Value("${app.ratelimit.register-per-minute:5}") int registerLimit,
                           @Value("${app.ratelimit.write-per-minute:60}") int writeLimit,
                           @Value("${app.ratelimit.public-per-minute:60}") int publicLimit) {
        this.enabled = enabled; this.loginLimit = loginLimit; this.registerLimit = registerLimit;
        this.writeLimit = writeLimit; this.publicLimit = publicLimit;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (enabled) {
            String path = req.getServletPath(), m = req.getMethod();
            String bucket = null; int limit = 0;
            if ("POST".equals(m) && (path.equals("/auth/login") || path.equals("/auth/forgot-password")
                    || path.equals("/auth/reset-password") || path.equals("/auth/enroll")
                    || path.equals("/auth/bootstrap-admin") || path.equals("/auth/verify-email"))) { bucket = "login"; limit = loginLimit; }
            else if ("POST".equals(m) && path.equals("/auth/refresh")) { bucket = "refresh"; limit = writeLimit; }
            else if ("POST".equals(m) && path.equals("/auth/register")) { bucket = "register"; limit = registerLimit; }
            else if ("GET".equals(m) && path.startsWith("/public/")) { bucket = "public"; limit = publicLimit; }   // unauthenticated reads
            else if (!"GET".equals(m) && !"OPTIONS".equals(m) && !"HEAD".equals(m)) { bucket = "write"; limit = writeLimit; }
            if (bucket != null) {
                String key = bucket + ":" + req.getRemoteAddr();
                if (!limiter.tryAcquire(key, limit)) {
                    res.setStatus(429);
                    res.setHeader("Retry-After", String.valueOf(limiter.retryAfterSeconds(key)));
                    res.setContentType("application/json");
                    res.getWriter().write("{\"success\":false,\"message\":\"Too many requests. Please try again shortly.\"}");
                    return;
                }
            }
        }
        chain.doFilter(req, res);
    }

    @Scheduled(fixedDelay = 300_000)
    public void cleanup() { limiter.evictExpired(); }
}
