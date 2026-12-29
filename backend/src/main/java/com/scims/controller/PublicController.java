package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.service.AnnouncementService;
import com.scims.service.AreaAnalyticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.Set;

/**
 * Unauthenticated endpoints. They expose only what is safe for anyone to see: published announcements addressed
 * to everyone/citizens, and complaint counts per ~1 km cell with small cells suppressed. No titles, descriptions,
 * reporter details, exact coordinates, timestamps or reference numbers ever leave through here.
 */
@RestController
@RequestMapping("/public")
@RequiredArgsConstructor
public class PublicController {
    private final AnnouncementService announcements;
    private final AreaAnalyticsService analytics;

    @GetMapping("/announcements")
    public ResponseEntity<ApiResponse<List<AnnouncementService.View>>> announcements() {
        List<AnnouncementService.View> list = announcements.active(Set.of("ALL", "CITIZENS")).stream()
                .map(v -> new AnnouncementService.View(v.id(), v.title(), v.body(), v.severity(), v.audience(), true, null, null, null, null))
                .toList();
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofSeconds(60)).cachePublic()).body(ApiResponse.success(list));
    }

    @GetMapping("/area-summary")
    public ResponseEntity<ApiResponse<AreaAnalyticsService.PublicAreas>> areaSummary() {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofSeconds(300)).cachePublic()).body(ApiResponse.success(analytics.publicAreas()));
    }
}
