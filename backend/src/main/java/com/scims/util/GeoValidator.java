package com.scims.util;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

/**
 * Server-side validation of complaint coordinates. The browser is never trusted:
 * ranges, pairing, the "0,0" placeholder and GPS provenance are all re-checked here.
 * Pure Java so it can be unit-tested without Spring.
 */
public final class GeoValidator {
    private GeoValidator() {}

    public static final String GPS = "GPS";
    public static final String MANUAL = "MANUAL";
    public static final String GPS_ADJUSTED = "GPS_ADJUSTED";
    /** A point chosen from an address-search result (a geocoder match, not a measurement). Carries no accuracy. */
    public static final String SEARCH = "SEARCH";
    public static final double MAX_ACCURACY_METRES = 100_000d;
    static final Duration MAX_FUTURE_SKEW = Duration.ofMinutes(5);
    static final Duration MAX_FIX_AGE = Duration.ofHours(24);

    /** Normalised location; every field is null when the complaint has no coordinates. */
    public record Result(Double latitude, Double longitude, Double accuracyMetres, String source,
                         LocalDateTime capturedAt) {
        public static final Result NONE = new Result(null, null, null, null, null);
        public boolean hasLocation() { return latitude != null; }
    }

    public static boolean isValidLatitude(Double v) { return v != null && !v.isNaN() && !v.isInfinite() && v >= -90d && v <= 90d; }
    public static boolean isValidLongitude(Double v) { return v != null && !v.isNaN() && !v.isInfinite() && v >= -180d && v <= 180d; }

    /** Rounds to 6 decimals (about 0.11 m), the useful limit of consumer GPS. */
    public static double round6(double v) { return Math.round(v * 1_000_000d) / 1_000_000d; }

    public static Result validate(Double lat, Double lon, Double accuracy, String source, Instant fixTime, Instant now) {
        return validate(lat, lon, accuracy, source, fixTime, now, ZoneId.systemDefault());
    }

    public static Result validate(Double lat, Double lon, Double accuracy, String source, Instant fixTime,
                                  Instant now, ZoneId zone) {
        if (lat == null && lon == null) return Result.NONE;
        if (lat == null || lon == null) throw new IllegalArgumentException("Latitude and longitude must be provided together");
        if (!isValidLatitude(lat)) throw new IllegalArgumentException("Latitude must be between -90 and 90");
        if (!isValidLongitude(lon)) throw new IllegalArgumentException("Longitude must be between -180 and 180");
        if (lat == 0d && lon == 0d) throw new IllegalArgumentException("Coordinates 0,0 are a placeholder, not a real location");

        String src = source == null || source.isBlank() ? (accuracy != null ? GPS : MANUAL) : source.trim().toUpperCase();
        if (!GPS.equals(src) && !MANUAL.equals(src) && !GPS_ADJUSTED.equals(src) && !SEARCH.equals(src)) {
            throw new IllegalArgumentException("Location source must be GPS, MANUAL, GPS_ADJUSTED or SEARCH");
        }
        Double acc = null;
        LocalDateTime captured = LocalDateTime.ofInstant(now, zone);
        if (GPS.equals(src)) {
            if (accuracy != null) {
                if (accuracy.isNaN() || accuracy.isInfinite() || accuracy < 0d || accuracy > MAX_ACCURACY_METRES) {
                    throw new IllegalArgumentException("GPS accuracy must be between 0 and " + (long) MAX_ACCURACY_METRES + " metres");
                }
                acc = Math.round(accuracy * 10d) / 10d;
            }
            if (fixTime != null) {
                if (fixTime.isAfter(now.plus(MAX_FUTURE_SKEW))) throw new IllegalArgumentException("GPS timestamp is in the future");
                if (fixTime.isBefore(now.minus(MAX_FIX_AGE))) throw new IllegalArgumentException("GPS reading is too old; capture the location again");
                captured = LocalDateTime.ofInstant(fixTime, zone);
            }
        }
        // MANUAL and GPS_ADJUSTED pins carry no accuracy: a dragged pin is not a measured GPS position.
        return new Result(round6(lat), round6(lon), acc, src, captured);
    }

    /** Human-readable accuracy band used by the UI and by reports. */
    public static String accuracyBand(Double metres) {
        if (metres == null) return "UNKNOWN";
        if (metres <= 20d) return "GOOD";
        if (metres <= 100d) return "FAIR";
        return "POOR";
    }
}
