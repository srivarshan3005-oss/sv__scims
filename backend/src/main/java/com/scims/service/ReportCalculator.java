package com.scims.service;

import com.scims.entity.Complaint;
import com.scims.entity.ComplaintStatus;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/** Pure aggregation over already-loaded complaints (no I/O) so it can be tested in isolation. */
public final class ReportCalculator {
    private ReportCalculator() {}

    public record DepartmentRow(String department, long total, long resolved, long overdue, Double avgResolutionHours) {}
    public record Summary(long total, Map<String, Long> byStatus, Map<String, Long> byPriority, Map<String, Long> byCategory,
                          long resolved, Double avgResolutionHours, long overdueOpen, long escalated,
                          Double slaCompliancePercent, List<DepartmentRow> departments) {}

    public static Summary compute(List<Complaint> list, LocalDateTime now) {
        Map<String, Long> byStatus = new TreeMap<>(), byPriority = new TreeMap<>(), byCategory = new TreeMap<>();
        Map<String, List<Complaint>> byDept = new TreeMap<>();
        long resolved = 0, overdueOpen = 0, escalated = 0, slaMet = 0, slaMissed = 0;
        double hoursSum = 0; long hoursN = 0;

        for (Complaint c : list) {
            byStatus.merge(c.getStatus().name(), 1L, Long::sum);
            byPriority.merge(c.getPriority().name(), 1L, Long::sum);
            byCategory.merge(c.getCategory().getName(), 1L, Long::sum);
            byDept.computeIfAbsent(c.getDepartment() != null ? c.getDepartment().getName() : "Unassigned", k -> new ArrayList<>()).add(c);
            if (c.getEscalationLevel() != null && c.getEscalationLevel() > 0) escalated++;
            boolean done = c.getStatus() == ComplaintStatus.RESOLVED || c.getStatus() == ComplaintStatus.CLOSED;
            if (done && c.getResolvedAt() != null) {
                resolved++;
                hoursSum += hours(c.getCreatedAt(), c.getResolvedAt()); hoursN++;
                if (c.getSlaDueAt() != null) { if (!c.getResolvedAt().isAfter(c.getSlaDueAt())) slaMet++; else slaMissed++; }
            } else if (isOpen(c) && c.getSlaDueAt() != null && c.getSlaDueAt().isBefore(now)) {
                overdueOpen++; slaMissed++;
            }
        }

        List<DepartmentRow> rows = new ArrayList<>();
        for (Map.Entry<String, List<Complaint>> e : byDept.entrySet()) {
            long total = e.getValue().size(), res = 0, over = 0; double hs = 0; long hn = 0;
            for (Complaint c : e.getValue()) {
                if ((c.getStatus() == ComplaintStatus.RESOLVED || c.getStatus() == ComplaintStatus.CLOSED) && c.getResolvedAt() != null) { res++; hs += hours(c.getCreatedAt(), c.getResolvedAt()); hn++; }
                else if (isOpen(c) && c.getSlaDueAt() != null && c.getSlaDueAt().isBefore(now)) over++;
            }
            rows.add(new DepartmentRow(e.getKey(), total, res, over, hn == 0 ? null : round(hs / hn)));
        }
        long judged = slaMet + slaMissed;
        return new Summary(list.size(), byStatus, byPriority, byCategory, resolved,
                hoursN == 0 ? null : round(hoursSum / hoursN), overdueOpen, escalated,
                judged == 0 ? null : round(100.0 * slaMet / judged), rows);
    }

    private static boolean isOpen(Complaint c) { return c.getStatus() == ComplaintStatus.PENDING || c.getStatus() == ComplaintStatus.IN_PROGRESS; }
    private static double hours(LocalDateTime a, LocalDateTime b) { return Duration.between(a, b).toMinutes() / 60.0; }
    private static double round(double v) { return Math.round(v * 10.0) / 10.0; }
}
