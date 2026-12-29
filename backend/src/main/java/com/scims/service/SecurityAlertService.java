package com.scims.service;

import com.scims.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;

/**
 * Raises an in-app notification to every Super Admin when the audit trail shows repeated hostile-looking sign-in activity
 * (many failed or blocked sign-ins, or wrong-portal attempts, for one account within the window). Rule based: no AI, no external service.
 * The same alert is not repeated within the cool-down.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SecurityAlertService {
    public static final String TYPE = "SECURITY_ALERT";
    public static final List<String> WATCHED = List.of("LOGIN_FAILED", "LOGIN_BLOCKED", "LOGIN_WRONG_PORTAL");

    public record Finding(String key, String message) {}

    private final AuditLogRepository audit;
    private final NotificationService notifications;

    @Value("${app.security.alert-window-minutes:15}") private long windowMinutes = 15;
    @Value("${app.security.alert-threshold:5}") private int threshold = 5;
    @Value("${app.security.alert-cooldown-minutes:60}") private long cooldownMinutes = 60;

    private final Map<String, LocalDateTime> lastRaised = new HashMap<>();

    /** Pure rule, unit-tested: rows are {email, action, count}. */
    static List<Finding> evaluate(List<Object[]> rows, int threshold, long windowMinutes) {
        Map<String, Long> perAccount = new TreeMap<>();
        for (Object[] r : rows) {
            String email = r[0] == null ? "(unknown account)" : String.valueOf(r[0]);
            perAccount.merge(email, ((Number) r[2]).longValue(), Long::sum);
        }
        List<Finding> out = new ArrayList<>();
        perAccount.forEach((email, n) -> {
            if (n >= threshold) out.add(new Finding("acct:" + email, n + " suspicious sign-in events for " + email + " in the last " + windowMinutes + " minutes."));
        });
        return out;
    }

    @Scheduled(fixedDelayString = "${app.security.alert-check-ms:300000}", initialDelayString = "${app.security.alert-check-ms:300000}")
    public void check() {
        try {
            LocalDateTime now = LocalDateTime.now();
            List<Finding> findings = evaluate(audit.countByActorAndActionSince(now.minusMinutes(windowMinutes), WATCHED), threshold, windowMinutes);
            for (Finding f : findings) {
                LocalDateTime last = lastRaised.get(f.key());
                if (last != null && last.isAfter(now.minusMinutes(cooldownMinutes))) continue;
                lastRaised.put(f.key(), now);
                notifications.notifySuperAdmins(TYPE, "Security alert", f.message(), null);
                log.warn("Security alert: {}", f.message());
            }
            lastRaised.values().removeIf(t -> t.isBefore(now.minusMinutes(cooldownMinutes)));
        } catch (Exception e) {
            log.error("Security alert check failed: {}", e.getClass().getSimpleName());
        }
    }
}
