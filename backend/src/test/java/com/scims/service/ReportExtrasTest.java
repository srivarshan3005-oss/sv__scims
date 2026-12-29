package com.scims.service;

import com.scims.entity.Complaint;
import com.scims.entity.ComplaintStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ReportExtrasTest {
    private static Complaint c(String locality, ComplaintStatus s, LocalDateTime created) {
        Complaint x = new Complaint();
        x.setLocality(locality); x.setStatus(s); x.setCreatedAt(created);
        return x;
    }

    @Test void groupsByLocalityAndCountsUnknownSeparately() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 9, 12, 0);
        ReportExtras.Extras e = ReportExtras.compute(List.of(
                c("Ward A", ComplaintStatus.PENDING, now.minusDays(1)), c("Ward A", ComplaintStatus.RESOLVED, now.minusDays(5)),
                c("Ward B", ComplaintStatus.IN_PROGRESS, now.minusDays(40)), c(null, ComplaintStatus.PENDING, now.minusDays(2)),
                c(" ", ComplaintStatus.CLOSED, now.minusDays(2))), now);
        assertEquals(2, e.localities().size());
        assertEquals("Ward A", e.localities().get(0).locality());
        assertEquals(2, e.localities().get(0).total());
        assertEquals(1, e.localities().get(0).open());
        assertEquals(1, e.localities().get(0).resolved());
        assertEquals(2, e.withoutLocality());
    }

    @Test void ageingCountsOnlyOpenComplaints() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 9, 12, 0);
        ReportExtras.Extras e = ReportExtras.compute(List.of(
                c("A", ComplaintStatus.PENDING, now.minusHours(5)), c("A", ComplaintStatus.PENDING, now.minusDays(3)),
                c("A", ComplaintStatus.IN_PROGRESS, now.minusDays(40)), c("A", ComplaintStatus.RESOLVED, now.minusDays(40))), now);
        assertEquals(1, e.openAgeing().get(0).count());
        assertEquals(1, e.openAgeing().get(1).count());
        assertEquals(1, e.openAgeing().get(5).count());
        assertEquals(3, e.openAgeing().stream().mapToLong(ReportExtras.AgeBucket::count).sum());
    }

    @Test void bucketBoundaries() {
        assertEquals(0, ReportExtras.bucket(1)); assertEquals(1, ReportExtras.bucket(2)); assertEquals(2, ReportExtras.bucket(7));
        assertEquals(3, ReportExtras.bucket(14)); assertEquals(4, ReportExtras.bucket(30)); assertEquals(5, ReportExtras.bucket(31));
    }
}
