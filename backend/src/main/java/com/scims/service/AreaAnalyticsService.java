package com.scims.service;

import com.scims.exception.BadRequestException;
import com.scims.repository.ComplaintRepository;
import com.scims.util.AreaAggregator;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Area-level analytics: exact counts for staff, k-suppressed counts for the public page. */
@Service
@RequiredArgsConstructor
public class AreaAnalyticsService {
    private static final int MAX_ROWS = 20_000;
    private static final int MAX_DAYS = 366;

    public record StaffAreas(List<AreaAggregator.Cell> cells, double cellDegrees, int complaints, boolean truncated) {}
    public record PublicAreas(List<PublicCell> cells, double cellDegrees, int minCount, int windowDays, LocalDateTime generatedAt) {}
    public record PublicCell(double latitude, double longitude, long total, long open, long resolved, java.util.Map<String, Long> byCategory) {}

    private final ComplaintRepository repository;

    @Value("${app.public.min-cell-count:5}") private int minCellCount;
    @Value("${app.public.window-days:90}") private int windowDays;
    @Value("${app.public.cache-seconds:300}") private int cacheSeconds;

    private volatile PublicAreas cached;
    private volatile long cachedAtMillis;

    private List<AreaAggregator.Point> load(LocalDateTime from, LocalDateTime to, Long departmentId) {
        List<Object[]> rows = repository.findGeoForAnalytics(from, to, departmentId, PageRequest.of(0, MAX_ROWS + 1));
        List<AreaAggregator.Point> pts = new ArrayList<>(Math.min(rows.size(), MAX_ROWS));
        for (Object[] r : rows) {
            if (pts.size() >= MAX_ROWS) break;
            pts.add(new AreaAggregator.Point(((Number) r[0]).doubleValue(), ((Number) r[1]).doubleValue(), String.valueOf(r[2]), (String) r[3]));
        }
        return pts;
    }

    @Transactional(readOnly = true)
    public StaffAreas staffAreas(LocalDate from, LocalDate to, Long departmentId) {
        LocalDate t = to != null ? to : LocalDate.now();
        LocalDate f = from != null ? from : t.minusDays(30);
        if (f.isAfter(t)) throw new BadRequestException("'from' must not be after 'to'");
        if (f.plusDays(MAX_DAYS).isBefore(t)) throw new BadRequestException("Date range may not exceed " + MAX_DAYS + " days");
        List<Object[]> probe = repository.findGeoForAnalytics(f.atStartOfDay(), t.plusDays(1).atStartOfDay(), departmentId, PageRequest.of(0, MAX_ROWS + 1));
        boolean truncated = probe.size() > MAX_ROWS;
        List<AreaAggregator.Point> pts = new ArrayList<>();
        for (Object[] r : probe) {
            if (pts.size() >= MAX_ROWS) break;
            pts.add(new AreaAggregator.Point(((Number) r[0]).doubleValue(), ((Number) r[1]).doubleValue(), String.valueOf(r[2]), (String) r[3]));
        }
        return new StaffAreas(AreaAggregator.aggregate(pts, AreaAggregator.DEFAULT_CELL_DEGREES, 1, true), AreaAggregator.DEFAULT_CELL_DEGREES, pts.size(), truncated);
    }

    /** Public aggregates: fixed recent window, cells and categories below the threshold removed, cached to protect the database. */
    @Transactional(readOnly = true)
    public PublicAreas publicAreas() {
        long now = System.currentTimeMillis();
        PublicAreas c = cached;
        if (c != null && now - cachedAtMillis < cacheSeconds * 1000L) return c;
        LocalDateTime to = LocalDateTime.now().plusDays(1);
        List<AreaAggregator.Point> pts = load(to.minusDays(windowDays + 1L), to, null);
        List<PublicCell> cells = new ArrayList<>();
        for (AreaAggregator.Cell cell : AreaAggregator.aggregate(pts, AreaAggregator.DEFAULT_CELL_DEGREES, Math.max(minCellCount, 3), true)) {
            cells.add(new PublicCell(cell.centerLatitude(), cell.centerLongitude(), cell.total(), cell.open(), cell.resolved(), cell.byCategory()));
        }
        PublicAreas fresh = new PublicAreas(cells, AreaAggregator.DEFAULT_CELL_DEGREES, Math.max(minCellCount, 3), windowDays, LocalDateTime.now());
        cached = fresh; cachedAtMillis = now;
        return fresh;
    }
}
