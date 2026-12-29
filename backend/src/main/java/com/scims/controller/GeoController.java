package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.GeoService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Authenticated geocoding and routing (see GeoService). Never returns data the provider did not return. */
@RestController
@RequestMapping("/geo")
@RequiredArgsConstructor
public class GeoController {
    private final GeoService geo;

    @GetMapping("/reverse")
    public ResponseEntity<ApiResponse<GeoService.GeocodeResult>> reverse(@AuthenticationPrincipal UserDetailsImpl me,
            @RequestParam double lat, @RequestParam double lng, @RequestParam(defaultValue = "en") String lang) {
        return ResponseEntity.ok(ApiResponse.success("OK", geo.reverse(me.getId(), lat, lng, lang)));
    }

    @GetMapping("/search")
    public ResponseEntity<ApiResponse<GeoService.GeocodeResult>> search(@AuthenticationPrincipal UserDetailsImpl me,
            @RequestParam String q, @RequestParam(defaultValue = "en") String lang) {
        return ResponseEntity.ok(ApiResponse.success("OK", geo.search(me.getId(), q, lang)));
    }

    @GetMapping("/route")
    public ResponseEntity<ApiResponse<GeoService.RouteResult>> route(@AuthenticationPrincipal UserDetailsImpl me,
            @RequestParam double fromLat, @RequestParam double fromLng, @RequestParam double toLat, @RequestParam double toLng,
            @RequestParam(defaultValue = "driving") String profile) {
        return ResponseEntity.ok(ApiResponse.success("OK", geo.route(me.getId(), fromLat, fromLng, toLat, toLng, profile)));
    }
}
