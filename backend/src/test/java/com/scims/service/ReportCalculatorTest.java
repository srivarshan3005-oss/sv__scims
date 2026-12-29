package com.scims.service;

import com.scims.entity.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ReportCalculatorTest {
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 6, 10, 12, 0);
    private final Department roads = Department.builder().id(1L).name("Roads").build();
    private final Category cat = Category.builder().id(1L).name("Potholes").build();

    private Complaint c(ComplaintStatus s, Priority p, LocalDateTime created, LocalDateTime due, LocalDateTime resolved, int esc) {
        Complaint x = new Complaint();
        x.setStatus(s); x.setPriority(p); x.setCreatedAt(created); x.setSlaDueAt(due); x.setResolvedAt(resolved);
        x.setEscalationLevel(esc); x.setDepartment(roads); x.setCategory(cat);
        return x;
    }

    @Test void computesCountsSlaAndResolutionTime() {
        LocalDateTime t0 = NOW.minusDays(5);
        List<Complaint> list = List.of(
            c(ComplaintStatus.RESOLVED, Priority.HIGH, t0, t0.plusHours(72), t0.plusHours(10), 0),   // met, 10 h
            c(ComplaintStatus.RESOLVED, Priority.HIGH, t0, t0.plusHours(5), t0.plusHours(20), 1),    // missed, 20 h
            c(ComplaintStatus.PENDING, Priority.LOW, t0, t0.plusHours(24), null, 1));                // open and overdue
        ReportCalculator.Summary s = ReportCalculator.compute(list, NOW);
        assertEquals(3, s.total());
        assertEquals(2, s.resolved());
        assertEquals(15.0, s.avgResolutionHours(), 0.01);
        assertEquals(1, s.overdueOpen());
        assertEquals(2, s.escalated());
        assertEquals(33.3, s.slaCompliancePercent(), 0.1);   // 1 met of 3 judged
        assertEquals(2L, s.byPriority().get("HIGH"));
        assertEquals(1, s.departments().size());
    }

    @Test void emptyInputGivesNullAveragesNotErrors() {
        ReportCalculator.Summary s = ReportCalculator.compute(List.of(), NOW);
        assertEquals(0, s.total()); assertNull(s.avgResolutionHours()); assertNull(s.slaCompliancePercent());
    }
}
