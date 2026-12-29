package com.scims.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.scims.dto.response.ApiResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.PreferenceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Per-user data, always scoped to the authenticated principal (no user id is ever accepted from the client). */
@RestController
@RequestMapping("/me")
@PreAuthorize("isAuthenticated()")
@RequiredArgsConstructor
public class PreferenceController {
    private final PreferenceService service;

    public record SaveFilterBody(String scope, String name, JsonNode filter) {}

    @GetMapping("/filters")
    public ResponseEntity<ApiResponse<List<PreferenceService.FilterView>>> filters(@RequestParam String scope, @AuthenticationPrincipal UserDetailsImpl u) {
        return ResponseEntity.ok(ApiResponse.success(service.list(u.getId(), scope)));
    }

    @PostMapping("/filters")
    public ResponseEntity<ApiResponse<PreferenceService.FilterView>> save(@RequestBody SaveFilterBody b, @AuthenticationPrincipal UserDetailsImpl u) {
        return ResponseEntity.status(201).body(ApiResponse.success("Filter saved", service.save(u.getId(), b.scope(), b.name(), b.filter())));
    }

    @DeleteMapping("/filters/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id, @AuthenticationPrincipal UserDetailsImpl u) {
        service.delete(u.getId(), id);
        return ResponseEntity.ok(ApiResponse.success("Filter deleted", null));
    }

    @GetMapping("/dashboard-layout")
    public ResponseEntity<ApiResponse<PreferenceService.Layout>> layout(@AuthenticationPrincipal UserDetailsImpl u) {
        return ResponseEntity.ok(ApiResponse.success(service.layout(u.getId())));
    }

    @PutMapping("/dashboard-layout")
    public ResponseEntity<ApiResponse<PreferenceService.Layout>> saveLayout(@RequestBody PreferenceService.Layout b, @AuthenticationPrincipal UserDetailsImpl u) {
        return ResponseEntity.ok(ApiResponse.success("Layout saved", service.saveLayout(u.getId(), b)));
    }

    @DeleteMapping("/dashboard-layout")
    public ResponseEntity<ApiResponse<Void>> reset(@AuthenticationPrincipal UserDetailsImpl u) {
        service.resetLayout(u.getId());
        return ResponseEntity.ok(ApiResponse.success("Layout reset", null));
    }
}
