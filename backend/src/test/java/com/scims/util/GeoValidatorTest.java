package com.scims.util;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

class GeoValidatorTest {
    private static final Instant NOW = Instant.parse("2026-12-06T10:00:00Z");

    private static GeoValidator.Result v(Double lat, Double lon, Double acc, String src, Instant fix) {
        return GeoValidator.validate(lat, lon, acc, src, fix, NOW, ZoneOffset.UTC);
    }

    @Test void noCoordinatesMeansNoLocation() {
        GeoValidator.Result r = v(null, null, 12.0, "GPS", NOW);
        assertFalse(r.hasLocation());
        assertNull(r.source());
        assertNull(r.accuracyMetres());
    }

    @Test void latitudeAndLongitudeMustComeTogether() {
        assertThrows(IllegalArgumentException.class, () -> v(11.0, null, null, null, null));
        assertThrows(IllegalArgumentException.class, () -> v(null, 77.0, null, null, null));
    }

    @Test void boundariesAreInclusiveAndOutsideIsRejected() {
        assertTrue(v(90.0, 180.0, null, "MANUAL", null).hasLocation());
        assertTrue(v(-90.0, -180.0, null, "MANUAL", null).hasLocation());
        assertThrows(IllegalArgumentException.class, () -> v(90.000001, 10.0, null, "MANUAL", null));
        assertThrows(IllegalArgumentException.class, () -> v(-90.000001, 10.0, null, "MANUAL", null));
        assertThrows(IllegalArgumentException.class, () -> v(10.0, 180.000001, null, "MANUAL", null));
        assertThrows(IllegalArgumentException.class, () -> v(10.0, -180.000001, null, "MANUAL", null));
    }

    @Test void nanInfinityAndNullIslandAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> v(Double.NaN, 10.0, null, "MANUAL", null));
        assertThrows(IllegalArgumentException.class, () -> v(10.0, Double.POSITIVE_INFINITY, null, "MANUAL", null));
        assertThrows(IllegalArgumentException.class, () -> v(0.0, 0.0, null, "MANUAL", null));
        assertTrue(v(0.0, 0.5, null, "MANUAL", null).hasLocation()); // only the exact 0,0 placeholder is refused
    }

    @Test void coordinatesAreRoundedToSixDecimals() {
        GeoValidator.Result r = v(11.01684123456, 76.95583987654, null, "MANUAL", null);
        assertEquals(11.016841, r.latitude(), 1e-9);
        assertEquals(76.95584, r.longitude(), 1e-9);
    }

    @Test void sourceDefaultsFromAccuracyAndMustBeKnown() {
        assertEquals("GPS", v(11.0, 77.0, 8.0, null, null).source());
        assertEquals("MANUAL", v(11.0, 77.0, null, null, null).source());
        assertEquals("GPS_ADJUSTED", v(11.0, 77.0, null, "gps_adjusted", null).source());
        assertThrows(IllegalArgumentException.class, () -> v(11.0, 77.0, null, "SATELLITE", null));
    }

    @Test void accuracyOnlyKeptForPlainGpsAndValidated() {
        assertEquals(12.3, v(11.0, 77.0, 12.34, "GPS", null).accuracyMetres(), 1e-9);
        assertNull(v(11.0, 77.0, 12.0, "MANUAL", null).accuracyMetres());
        assertNull(v(11.0, 77.0, 12.0, "GPS_ADJUSTED", null).accuracyMetres());
        assertThrows(IllegalArgumentException.class, () -> v(11.0, 77.0, -1.0, "GPS", null));
        assertThrows(IllegalArgumentException.class, () -> v(11.0, 77.0, 100_000.1, "GPS", null));
        assertThrows(IllegalArgumentException.class, () -> v(11.0, 77.0, Double.NaN, "GPS", null));
        assertEquals(0.0, v(11.0, 77.0, 0.0, "GPS", null).accuracyMetres(), 1e-9);
    }

    @Test void gpsTimestampMustBeRecentAndNotInTheFuture() {
        assertEquals(java.time.LocalDateTime.of(2026, 12, 6, 9, 59, 0), v(11.0, 77.0, 5.0, "GPS", NOW.minusSeconds(60)).capturedAt());
        assertThrows(IllegalArgumentException.class, () -> v(11.0, 77.0, 5.0, "GPS", NOW.plusSeconds(600)));
        assertThrows(IllegalArgumentException.class, () -> v(11.0, 77.0, 5.0, "GPS", NOW.minusSeconds(25 * 3600)));
        // a clock a minute fast is tolerated
        assertTrue(v(11.0, 77.0, 5.0, "GPS", NOW.plusSeconds(60)).hasLocation());
    }

    @Test void manualPinsIgnoreClientTimestamp() {
        assertEquals(java.time.LocalDateTime.of(2026, 12, 6, 10, 0, 0), v(11.0, 77.0, null, "MANUAL", NOW.minusSeconds(99999)).capturedAt());
    }

    @Test void accuracyBands() {
        assertEquals("UNKNOWN", GeoValidator.accuracyBand(null));
        assertEquals("GOOD", GeoValidator.accuracyBand(20.0));
        assertEquals("FAIR", GeoValidator.accuracyBand(20.1));
        assertEquals("FAIR", GeoValidator.accuracyBand(100.0));
        assertEquals("POOR", GeoValidator.accuracyBand(100.1));
    }
}
