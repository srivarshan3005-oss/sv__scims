package com.scims.util;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Buckets complaint coordinates into a fixed lat/lon grid. Used for staff area analytics (exact counts)
 * and for the public summary (small cells suppressed so no individual report can be singled out).
 */
public final class AreaAggregator {
    private AreaAggregator() {}

    /** Roughly 1.1 km at the equator. */
    public static final double DEFAULT_CELL_DEGREES = 0.01d;

    public record Point(double latitude, double longitude, String status, String category) {}

    public record Cell(double centerLatitude, double centerLongitude, long total, long open, long resolved,
                       Map<String, Long> byCategory) {}

    public static boolean isOpen(String status) { return "PENDING".equals(status) || "IN_PROGRESS".equals(status); }
    public static boolean isResolved(String status) { return "RESOLVED".equals(status) || "CLOSED".equals(status); }

    static long cellIndex(double v, double size) { return (long) Math.floor(v / size); }

    /**
     * @param minCount cells with fewer complaints than this are dropped (k-anonymity style suppression); use 1 for staff views
     * @param withCategories include per-category counts; for public output every category below minCount is also dropped
     */
    public static List<Cell> aggregate(List<Point> points, double cellDegrees, int minCount, boolean withCategories) {
        if (cellDegrees <= 0d) throw new IllegalArgumentException("cellDegrees must be positive");
        Map<String, long[]> counts = new HashMap<>();           // total, open, resolved
        Map<String, Map<String, Long>> cats = new HashMap<>();
        Map<String, double[]> centres = new HashMap<>();
        for (Point p : points) {
            long la = cellIndex(p.latitude(), cellDegrees), lo = cellIndex(p.longitude(), cellDegrees);
            String key = la + ":" + lo;
            long[] c = counts.computeIfAbsent(key, k -> new long[3]);
            c[0]++;
            if (isOpen(p.status())) c[1]++;
            if (isResolved(p.status())) c[2]++;
            centres.computeIfAbsent(key, k -> new double[]{(la + 0.5d) * cellDegrees, (lo + 0.5d) * cellDegrees});
            if (withCategories && p.category() != null) cats.computeIfAbsent(key, k -> new HashMap<>()).merge(p.category(), 1L, Long::sum);
        }
        List<Cell> out = new ArrayList<>();
        for (Map.Entry<String, long[]> e : counts.entrySet()) {
            long[] c = e.getValue();
            if (c[0] < Math.max(minCount, 1)) continue;
            Map<String, Long> byCat = new HashMap<>();
            if (withCategories) {
                for (Map.Entry<String, Long> ce : cats.getOrDefault(e.getKey(), Map.of()).entrySet()) {
                    if (ce.getValue() >= Math.max(minCount, 1)) byCat.put(ce.getKey(), ce.getValue());
                }
            }
            double[] ctr = centres.get(e.getKey());
            out.add(new Cell(round(ctr[0]), round(ctr[1]), c[0], c[1], c[2], byCat));
        }
        out.sort(Comparator.comparingLong(Cell::total).reversed().thenComparingDouble(Cell::centerLatitude).thenComparingDouble(Cell::centerLongitude));
        return out;
    }

    private static double round(double v) { return Math.round(v * 1_000_000d) / 1_000_000d; }
}
