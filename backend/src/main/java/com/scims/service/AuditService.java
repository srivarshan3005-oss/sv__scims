package com.scims.service;

import com.scims.entity.AuditLog;
import com.scims.repository.AuditLogRepository;
import com.scims.security.UserDetailsImpl;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.regex.Pattern;

/** Records who did what. Values are redacted and truncated; secrets must never be passed in. */
@Service
@RequiredArgsConstructor
public class AuditService {
    private static final Pattern SECRET = Pattern.compile("(?i)(password|passwd|token|secret|authorization)\\s*[=:]\\s*\\S+");
    private static final int MAX = 2000;

    private final AuditLogRepository repository;

    public static String sanitize(String v) {
        if (v == null) return null;
        String s = SECRET.matcher(v).replaceAll("$1=[REDACTED]");
        return s.length() > MAX ? s.substring(0, MAX) + "…" : s;
    }

    /** REQUIRES_NEW so a failed business transaction still leaves its security-relevant trail. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, String entityType, Long entityId, String oldValue, String newValue) {
        Long actorId = null; String actorEmail = "system";
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a != null && a.getPrincipal() instanceof UserDetailsImpl u) { actorId = u.getId(); actorEmail = u.getUsername(); }
        recordAs(actorId, actorEmail, action, entityType, entityId, oldValue, newValue);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAs(Long actorId, String actorEmail, String action, String entityType, Long entityId,
                         String oldValue, String newValue) {
        repository.save(AuditLog.builder()
                .actorId(actorId).actorEmail(actorEmail).action(action)
                .entityType(entityType).entityId(entityId)
                .oldValue(sanitize(oldValue)).newValue(sanitize(newValue))
                .ipAddress(currentIp()).build());
    }

    private static String currentIp() {
        try {
            if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes sra) {
                HttpServletRequest r = sra.getRequest();
                return r.getRemoteAddr();
            }
        } catch (IllegalStateException ignored) { /* no request bound (scheduler) */ }
        return null;
    }
}
