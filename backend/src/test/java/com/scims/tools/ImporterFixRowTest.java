package com.scims.tools;

import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class ImporterFixRowTest {
    @Test void emailsAreLowercased() {
        Map<String, Object> row = new HashMap<>(); row.put("email", "  User@Example.COM ");
        MysqlToPostgresImporter.fixRow("users", row, new ArrayList<>());
        assertEquals("user@example.com", row.get("email"));
    }

    @Test void invalidCoordinatesAreNulledAndReported() {
        Map<String, Object> row = new HashMap<>();
        row.put("id", 7L); row.put("latitude", 95.0); row.put("longitude", 10.0); row.put("gps_accuracy", 5.0);
        List<String> report = new ArrayList<>();
        MysqlToPostgresImporter.fixRow("complaints", row, report);
        assertNull(row.get("latitude")); assertNull(row.get("longitude")); assertNull(row.get("gps_accuracy"));
        assertEquals(1, report.size());
        assertTrue(report.get(0).contains("id=7"));
    }

    @Test void validCoordinatesAreUntouched() {
        Map<String, Object> row = new HashMap<>(); row.put("latitude", 11.0); row.put("longitude", 77.0);
        List<String> report = new ArrayList<>();
        MysqlToPostgresImporter.fixRow("complaints", row, report);
        assertEquals(11.0, row.get("latitude")); assertTrue(report.isEmpty());
    }

    @Test void halfPairedCoordinatesAreNulled() {
        Map<String, Object> row = new HashMap<>(); row.put("id", 1L); row.put("latitude", 11.0); row.put("longitude", null);
        MysqlToPostgresImporter.fixRow("complaints", row, new ArrayList<>());
        assertNull(row.get("latitude"));
    }
}
