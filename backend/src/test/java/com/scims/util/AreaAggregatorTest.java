package com.scims.util;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AreaAggregatorTest {
    private static List<AreaAggregator.Point> pts(int n, double lat, double lon, String status, String cat) {
        List<AreaAggregator.Point> l = new ArrayList<>();
        for (int i = 0; i < n; i++) l.add(new AreaAggregator.Point(lat + i * 1e-5, lon, status, cat));
        return l;
    }

    @Test void nearbyComplaintsShareACellAndFarOnesDoNot() {
        List<AreaAggregator.Point> p = new ArrayList<>(pts(3, 11.0105, 76.9605, "PENDING", "Road Damage"));
        p.addAll(pts(2, 11.2005, 76.9605, "RESOLVED", "Garbage"));
        List<AreaAggregator.Cell> cells = AreaAggregator.aggregate(p, 0.01, 1, true);
        assertEquals(2, cells.size());
        assertEquals(3, cells.get(0).total());
        assertEquals(3, cells.get(0).open());
        assertEquals(2, cells.get(1).resolved());
    }

    @Test void publicSuppressionDropsSmallCellsAndSmallCategories() {
        List<AreaAggregator.Point> p = new ArrayList<>(pts(5, 11.0105, 76.9605, "PENDING", "Road Damage"));
        p.addAll(pts(1, 11.0105, 76.9605, "PENDING", "Garbage"));  // same cell, but only 1 report in this category
        p.addAll(pts(4, 12.5005, 77.5005, "PENDING", "Road Damage")); // below k
        List<AreaAggregator.Cell> cells = AreaAggregator.aggregate(p, 0.01, 5, true);
        assertEquals(1, cells.size());
        assertEquals(6, cells.get(0).total());
        assertEquals(1, cells.get(0).byCategory().size());
        assertTrue(cells.get(0).byCategory().containsKey("Road Damage"));
    }

    @Test void centreIsCellCentreNotTheReportLocation() {
        List<AreaAggregator.Cell> cells = AreaAggregator.aggregate(pts(1, 11.01234, 76.96789, "PENDING", "x"), 0.01, 1, false);
        assertEquals(11.015, cells.get(0).centerLatitude(), 1e-9);
        assertEquals(76.965, cells.get(0).centerLongitude(), 1e-9);
    }

    @Test void negativeCoordinatesBucketConsistently() {
        List<AreaAggregator.Point> p = List.of(new AreaAggregator.Point(-0.001, -0.001, "PENDING", "x"), new AreaAggregator.Point(-0.009, -0.009, "PENDING", "x"));
        assertEquals(1, AreaAggregator.aggregate(p, 0.01, 1, false).size());
        assertThrows(IllegalArgumentException.class, () -> AreaAggregator.aggregate(p, 0, 1, false));
    }

    @Test void emptyInputGivesNoCells() { assertTrue(AreaAggregator.aggregate(List.of(), 0.01, 1, true).isEmpty()); }
}
