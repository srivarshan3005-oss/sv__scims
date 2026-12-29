package com.scims.util;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** Best-effort caller details (device label and IP) for session lists and audit; null outside a web request. */
public final class ClientInfo {
    private ClientInfo() {}

    private static HttpServletRequest request() {
        try {
            if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes sra) return sra.getRequest();
        } catch (IllegalStateException ignored) { /* no request bound */ }
        return null;
    }

    public static String userAgent() {
        HttpServletRequest r = request();
        return r == null ? null : r.getHeader("User-Agent");
    }

    public static String ip() {
        HttpServletRequest r = request();
        return r == null ? null : r.getRemoteAddr();
    }
}
