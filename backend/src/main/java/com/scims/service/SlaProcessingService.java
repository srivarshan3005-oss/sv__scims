package com.scims.service;

import com.scims.entity.*;
import com.scims.repository.ComplaintRepository;
import com.scims.repository.EscalationEventRepository;
import com.scims.util.ReferenceNumbers;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class SlaProcessingService {
    static final Set<ComplaintStatus> OPEN = EnumSet.of(ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS);
    private static final int LEVEL2_AFTER_HOURS = 24;

    private final ComplaintRepository complaintRepository;
    private final EscalationEventRepository escalationRepository;
    private final SlaService slaService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public record Result(int warned, int escalatedLevel1, int escalatedLevel2) {}

    /**
     * Idempotent and safe across multiple instances: each state change is a conditional UPDATE
     * (escalation_level = :from / sla_warned = false) and side effects only happen when it affected one row.
     */
    @Transactional
    public Result process(LocalDateTime now) {
        int warned = 0, l1 = 0, l2 = 0;

        // Look ahead as far as the longest configured warning window; the per-complaint check below
        // applies the exact window of the policy that governs each complaint.
        LocalDateTime warnHorizon = now.plusHours(slaService.warningLookaheadHours());
        for (Complaint c : complaintRepository.findDueSoonNotWarned(OPEN, now, warnHorizon)) {
            SlaPolicy p = slaService.resolve(deptId(c), c.getPriority());
            if (c.getSlaDueAt().minusHours(p.getWarnBeforeHours()).isAfter(now)) continue;
            if (complaintRepository.markWarned(c.getId()) == 1) {
                String ref = ReferenceNumbers.of(c.getId(), c.getCreatedAt());
                notificationService.notifyDepartment(deptId(c), NotificationService.SLA_WARNING,
                        "SLA deadline approaching", ref + " is due " + c.getSlaDueAt(), c.getId());
                warned++;
            }
        }

        for (Complaint c : complaintRepository.findOverdueNotEscalated(OPEN, now)) {
            SlaPolicy p = slaService.resolve(deptId(c), c.getPriority());
            if (!p.isEscalationEnabled()) continue;
            if (complaintRepository.bumpEscalation(c.getId(), 0, 1) == 1) {
                escalate(c, 1, "SLA deadline passed", false);
                l1++;
            }
        }

        for (Complaint c : complaintRepository.findLongOverdueLevelOne(OPEN, now.minusHours(LEVEL2_AFTER_HOURS))) {
            if (complaintRepository.bumpEscalation(c.getId(), 1, 2) == 1) {
                escalate(c, 2, "Overdue by more than " + LEVEL2_AFTER_HOURS + " hours", true);
                l2++;
            }
        }
        if (warned + l1 + l2 > 0) log.info("SLA scan: warned={}, level1={}, level2={}", warned, l1, l2);
        return new Result(warned, l1, l2);
    }

    private void escalate(Complaint c, int level, String reason, boolean adminsOnly) {
        escalationRepository.save(EscalationEvent.builder().complaintId(c.getId()).level(level).reason(reason).build());
        String ref = ReferenceNumbers.of(c.getId(), c.getCreatedAt());
        String title = "Complaint escalated (level " + level + ")";
        if (!adminsOnly) notificationService.notifyDepartment(deptId(c), NotificationService.ESCALATED, title, ref + ": " + reason, c.getId());
        notificationService.notifySuperAdmins(NotificationService.ESCALATED, title, ref + ": " + reason, c.getId());
        notificationService.notifyUser(c.getUser().getId(), NotificationService.ESCALATED,
                "Your complaint was escalated", ref + " is overdue and has been escalated for attention.", c.getId());
        auditService.record("COMPLAINT_ESCALATED", "COMPLAINT", c.getId(), "level=" + (level - 1), "level=" + level + " reason=" + reason);
    }

    private static Long deptId(Complaint c) { return c.getDepartment() != null ? c.getDepartment().getId() : null; }
}
