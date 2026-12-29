package com.scims.service;

import com.scims.entity.Complaint;
import com.scims.entity.ComplaintStatus;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/** Locality-wise and ageing reports, computed only from stored complaint records. Pure functions (unit tested). */
public final class ReportExtras {
    private ReportExtras() {}

    public record LocalityRow(String locality, long total, long open, long resolved) {}
    public record AgeBucket(String label, long count) {}
    public record Extras(List<LocalityRow> localities, long withoutLocality, List<AgeBucket> openAgeing) {}

    static final String[] BUCKETS = {"0-1 days", "2-3 days", "4-7 days", "8-14 days", "15-30 days", "over 30 days"};

    static boolean isOpen(ComplaintStatus s) { return s == ComplaintStatus.PENDING || s == ComplaintStatus.IN_PROGRESS; }

    public static Extras compute(List<Complaint> list, LocalDateTime now) {
        Map<String, long[]> byLoc = new HashMap<>();
        long unknown = 0;
        long[] age = new long[BUCKETS.length];
        for (Complaint c : list) {
            String loc = c.getLocality() == null || c.getLocality().isBlank() ? null : c.getLocality().trim();
            if (loc == null) unknown++;
            else {
                long[] a = byLoc.computeIfAbsent(loc, k -> new long[3]);
                a[0]++;
                if (isOpen(c.getStatus())) a[1]++;
                if (c.getStatus() == ComplaintStatus.RESOLVED || c.getStatus() == ComplaintStatus.CLOSED) a[2]++;
            }
            if (isOpen(c.getStatus()) && c.getCreatedAt() != null) age[bucket(Duration.between(c.getCreatedAt(), now).toDays())]++;
        }
        List<LocalityRow> rows = new ArrayList<>();
        byLoc.forEach((k, v) -> rows.add(new LocalityRow(k, v[0], v[1], v[2])));
        rows.sort(Comparator.comparingLong(LocalityRow::total).reversed().thenComparing(LocalityRow::locality));
        List<AgeBucket> buckets = new ArrayList<>();
        for (int i = 0; i < BUCKETS.length; i++) buckets.add(new AgeBucket(BUCKETS[i], age[i]));
        return new Extras(rows.size() > 25 ? rows.subList(0, 25) : rows, unknown, buckets);
    }

    static int bucket(long days) {
        if (days <= 1) return 0;
        if (days <= 3) return 1;
        if (days <= 7) return 2;
        if (days <= 14) return 3;
        if (days <= 30) return 4;
        return 5;
    }
}
