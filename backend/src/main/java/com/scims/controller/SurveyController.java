package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.SurveyService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class SurveyController {
    private final SurveyService service;

    // ---- Super Admin ----
    @GetMapping("/admin/surveys")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<SurveyService.SurveyView>>> list() {
        return ResponseEntity.ok(ApiResponse.success(service.listAdmin()));
    }

    @PostMapping("/admin/surveys")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<SurveyService.SurveyView>> create(@RequestBody SurveyService.CreateRequest body,
                                                                       @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.status(201).body(ApiResponse.success("Survey created as a draft", service.create(body, user.getId())));
    }

    public record StatusBody(String status) {}

    @PatchMapping("/admin/surveys/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<SurveyService.SurveyView>> status(@PathVariable Long id, @RequestBody StatusBody body) {
        return ResponseEntity.ok(ApiResponse.success("Survey updated", service.setStatus(id, body.status())));
    }

    @GetMapping("/admin/surveys/{id}/results")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<SurveyService.Results>> results(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(service.results(id)));
    }

    @DeleteMapping("/admin/surveys/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.ok(ApiResponse.success("Survey deleted", null));
    }

    // ---- Citizen ----
    @GetMapping("/citizen/surveys")
    @PreAuthorize("hasRole('CITIZEN')")
    public ResponseEntity<ApiResponse<List<SurveyService.SurveyView>>> open(@AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success(service.openFor(user.getId())));
    }

    @GetMapping("/citizen/surveys/{id}")
    @PreAuthorize("hasRole('CITIZEN')")
    public ResponseEntity<ApiResponse<SurveyService.SurveyView>> one(@PathVariable Long id, @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success(service.getOpen(id, user.getId())));
    }

    @PostMapping("/citizen/surveys/{id}/responses")
    @PreAuthorize("hasRole('CITIZEN')")
    public ResponseEntity<ApiResponse<Void>> submit(@PathVariable Long id, @RequestBody SurveyService.SubmitRequest body,
                                                    @AuthenticationPrincipal UserDetailsImpl user) {
        service.submit(id, user.getId(), body);
        return ResponseEntity.status(201).body(ApiResponse.success("Thank you for your feedback", null));
    }
}
