package com.scims.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.scims.exception.BadRequestException;
import com.scims.exception.TooManyRequestsException;
import com.scims.util.FixedWindowLimiter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Server-side proxy for geocoding (Nominatim) and routing (OSRM). The browser never calls those third parties directly,
 * results are cached (Nominatim's usage policy asks for it) and each user is rate limited. Every value returned comes
 * from the provider's response; when the provider is unreachable the answer says so (available=false) and nothing is invented.
 */
@Service
@Slf4j
public class GeoService {
    public record Place(String displayName, double latitude, double longitude, String road, String locality, String postalCode, String provider) {}
    public record GeocodeResult(boolean available, String reason, List<Place> places) {}
    public record Step(String type, String modifier, String name, double distanceM, double durationS) {}
    public record RouteResult(boolean available, String reason, String profile, Double distanceM, Double durationS,
                              List<double[]> geometry, List<Step> steps, String provider) {}

    private static final String NOMINATIM = "nominatim";
    private static final long CACHE_TTL_MS = 24L * 60 * 60 * 1000;
    private static final int CACHE_MAX = 2000;

    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private final Map<String, Object[]> cache = new ConcurrentHashMap<>();   // key -> {expiresAt, GeocodeResult}
    private final FixedWindowLimiter limiter = new FixedWindowLimiter(60_000L);

    @Value("${app.geo.enabled:true}") private boolean enabled = true;
    @Value("${app.geo.nominatim-url:https://nominatim.openstreetmap.org}") private String nominatimUrl = "https://nominatim.openstreetmap.org";
    @Value("${app.geo.routing-url-driving:https://routing.openstreetmap.de/routed-car}") private String driving = "https://routing.openstreetmap.de/routed-car";
    @Value("${app.geo.routing-url-walking:https://routing.openstreetmap.de/routed-foot}") private String walking = "https://routing.openstreetmap.de/routed-foot";
    @Value("${app.geo.routing-url-cycling:https://routing.openstreetmap.de/routed-bike}") private String cycling = "https://routing.openstreetmap.de/routed-bike";
    @Value("${app.geo.user-agent:SCIMS/2.0}") private String userAgent = "SCIMS/2.0";
    @Value("${app.geo.per-minute:30}") private int perMinute = 30;
    @Value("${app.geo.timeout-ms:6000}") private int timeoutMs = 6000;

    public GeocodeResult reverse(Long userId, double lat, double lng, String lang) {
        checkCoords(lat, lng);
        gate(userId);
        String key = "r:" + String.format(Locale.ROOT, "%.5f,%.5f", lat, lng) + ":" + safeLang(lang);
        GeocodeResult cached = cached(key);
        if (cached != null) return cached;
        String url = trimSlash(nominatimUrl) + "/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=" + lat + "&lon=" + lng + "&accept-language=" + safeLang(lang);
        try {
            JsonNode n = get(url);
            GeocodeResult r;
            if (n == null || n.has("error") || !n.has("lat")) r = new GeocodeResult(true, "NO_ADDRESS", List.of());
            else r = new GeocodeResult(true, null, List.of(toPlace(n)));
            put(key, r);
            return r;
        } catch (Exception e) {
            log.warn("Reverse geocoding failed: {}", e.getClass().getSimpleName());
            return new GeocodeResult(false, "PROVIDER_UNAVAILABLE", List.of());
        }
    }

    public GeocodeResult search(Long userId, String query, String lang) {
        if (query == null || query.trim().length() < 3) throw new BadRequestException("Type at least 3 characters to search.");
        if (query.length() > 200) throw new BadRequestException("Search text is too long.");
        gate(userId);
        String q = query.trim();
        String key = "s:" + q.toLowerCase(Locale.ROOT) + ":" + safeLang(lang);
        GeocodeResult cached = cached(key);
        if (cached != null) return cached;
        String url = trimSlash(nominatimUrl) + "/search?format=jsonv2&addressdetails=1&limit=6&accept-language=" + safeLang(lang)
                + "&q=" + URLEncoder.encode(q, StandardCharsets.UTF_8);
        try {
            JsonNode n = get(url);
            List<Place> out = new ArrayList<>();
            if (n != null && n.isArray()) for (JsonNode x : n) if (x.has("lat") && x.has("lon")) out.add(toPlace(x));
            GeocodeResult r = new GeocodeResult(true, out.isEmpty() ? "NO_RESULTS" : null, out);
            put(key, r);
            return r;
        } catch (Exception e) {
            log.warn("Address search failed: {}", e.getClass().getSimpleName());
            return new GeocodeResult(false, "PROVIDER_UNAVAILABLE", List.of());
        }
    }

    public RouteResult route(Long userId, double fromLat, double fromLng, double toLat, double toLng, String profile) {
        checkCoords(fromLat, fromLng); checkCoords(toLat, toLng);
        String p = profile == null ? "driving" : profile.toLowerCase(Locale.ROOT);
        String base = switch (p) { case "driving" -> driving; case "walking" -> walking; case "cycling" -> cycling;
            default -> throw new BadRequestException("Profile must be driving, walking or cycling."); };
        gate(userId);
        String url = trimSlash(base) + "/route/v1/driving/" + fromLng + "," + fromLat + ";" + toLng + "," + toLat
                + "?overview=full&geometries=geojson&steps=true&alternatives=false";
        try {
            JsonNode n = get(url);
            if (n == null || !"Ok".equals(n.path("code").asText()) || !n.path("routes").has(0))
                return new RouteResult(false, "NO_ROUTE", p, null, null, List.of(), List.of(), null);
            JsonNode r = n.path("routes").get(0);
            List<double[]> geom = new ArrayList<>();
            for (JsonNode c : r.path("geometry").path("coordinates")) geom.add(new double[]{c.get(1).asDouble(), c.get(0).asDouble()});   // [lat,lng]
            List<Step> steps = new ArrayList<>();
            for (JsonNode leg : r.path("legs")) for (JsonNode s : leg.path("steps"))
                steps.add(new Step(s.path("maneuver").path("type").asText(""), s.path("maneuver").path("modifier").asText(""),
                        s.path("name").asText(""), s.path("distance").asDouble(), s.path("duration").asDouble()));
            return new RouteResult(true, null, p, r.path("distance").asDouble(), r.path("duration").asDouble(), geom, steps, "osrm");
        } catch (Exception e) {
            log.warn("Routing failed: {}", e.getClass().getSimpleName());
            return new RouteResult(false, "PROVIDER_UNAVAILABLE", p, null, null, List.of(), List.of(), null);
        }
    }

    // ---- helpers ----

    static Place toPlace(JsonNode n) {
        JsonNode a = n.path("address");
        String locality = first(a, "suburb", "neighbourhood", "quarter", "city_district", "village", "town", "city", "county");
        return new Place(n.path("display_name").asText(null), n.path("lat").asDouble(), n.path("lon").asDouble(),
                first(a, "road", "pedestrian", "footway"), locality, blankToNull(a.path("postcode").asText(null)), NOMINATIM);
    }

    private static String first(JsonNode a, String... keys) {
        for (String k : keys) { String v = a.path(k).asText(null); if (v != null && !v.isBlank()) return v; }
        return null;
    }

    private static String blankToNull(String v) { return v == null || v.isBlank() ? null : v; }

    static void checkCoords(double lat, double lng) {
        if (Double.isNaN(lat) || Double.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)
            throw new BadRequestException("Latitude must be between -90 and 90 and longitude between -180 and 180.");
    }

    private static String safeLang(String l) { return "ta".equalsIgnoreCase(l) ? "ta" : "en"; }
    private static String trimSlash(String s) { return s.endsWith("/") ? s.substring(0, s.length() - 1) : s; }

    private void gate(Long userId) {
        if (!enabled) throw new BadRequestException("Address lookup is switched off on this server.");
        if (!limiter.tryAcquire("geo:" + userId, perMinute)) throw new TooManyRequestsException("Too many map lookups. Please wait a minute.");
    }

    private JsonNode get(String url) throws IOException, InterruptedException {
        HttpRequest req = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofMillis(timeoutMs))
                .header("User-Agent", userAgent).header("Accept", "application/json").GET().build();
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() / 100 != 2) throw new IOException("HTTP " + res.statusCode());
        return mapper.readTree(res.body());
    }

    private GeocodeResult cached(String key) {
        Object[] e = cache.get(key);
        if (e == null) return null;
        if ((long) e[0] < System.currentTimeMillis()) { cache.remove(key); return null; }
        return (GeocodeResult) e[1];
    }

    private void put(String key, GeocodeResult r) {
        if (cache.size() > CACHE_MAX) cache.clear();
        cache.put(key, new Object[]{System.currentTimeMillis() + CACHE_TTL_MS, r});
    }
}
