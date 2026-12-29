package com.scims.service;

import com.scims.entity.AuditLog;
import com.scims.entity.User;
import com.scims.repository.AuditLogRepository;
import com.scims.repository.ComplaintRepository;
import com.scims.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Sub Admin workload (from real complaint rows) and per-person activity history (from the audit trail). */
@Service
@RequiredArgsConstructor
public class StaffInsightService {
    public record Workload(Long userId, String fullName, String email, String department, boolean active,
                           long open, long overdue, long resolvedLast30Days) {}
    public record Activity(Long id, String action, String entityType, Long entityId, LocalDateTime at) {}

    private final UserRepository userRepository;
    private final ComplaintRepository complaintRepository;
    private final AuditLogRepository auditLogRepository;

    @Transactional(readOnly = true)
    public List<Workload> workload(LocalDateTime now) {
        Map<Long, Long> open = toMap(complaintRepository.openCountByAssignee());
        Map<Long, Long> overdue = toMap(complaintRepository.overdueCountByAssignee(now));
        Map<Long, Long> resolved = toMap(complaintRepository.resolvedSinceByAssignee(now.minusDays(30)));
        return userRepository.findAllSubAdmins().stream().map((User u) -> new Workload(u.getId(), u.getFullName(), u.getEmail(),
                u.getDepartment() == null ? null : u.getDepartment().getName(), Boolean.TRUE.equals(u.getIsActive()),
                open.getOrDefault(u.getId(), 0L), overdue.getOrDefault(u.getId(), 0L), resolved.getOrDefault(u.getId(), 0L))).toList();
    }

    @Transactional(readOnly = true)
    public Page<Activity> activity(Long userId, int page, int size) {
        Page<AuditLog> p = auditLogRepository.byActor(userId, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
        return p.map(a -> new Activity(a.getId(), a.getAction(), a.getEntityType(), a.getEntityId(), a.getCreatedAt()));
    }

    static Map<Long, Long> toMap(List<Object[]> rows) {
        Map<Long, Long> m = new HashMap<>();
        for (Object[] r : rows) m.put(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
        return m;
    }
}
