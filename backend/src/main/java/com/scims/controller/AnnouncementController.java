package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.AnnouncementService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

/** Super Admin publishing controls plus the read endpoint every signed-in role uses. */
@RestController
@RequiredArgsConstructor
public class AnnouncementController {
    private final AnnouncementService service;

    @GetMapping("/admin/announcements")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<AnnouncementService.View>>> all(@RequestParam(defaultValue = "0") int page,
                                                                          @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(ApiResponse.success(service.listAll(page, size)));
    }

    @PostMapping("/admin/announcements")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AnnouncementService.View>> create(@RequestBody AnnouncementService.Request body,
                                                                       @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.status(201).body(ApiResponse.success("Announcement saved as a draft", service.create(body, user.getId())));
    }

    @PutMapping("/admin/announcements/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AnnouncementService.View>> update(@PathVariable Long id, @RequestBody AnnouncementService.Request body) {
        return ResponseEntity.ok(ApiResponse.success("Announcement updated", service.update(id, body)));
    }

    @PatchMapping("/admin/announcements/{id}/publish")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AnnouncementService.View>> publish(@PathVariable Long id, @RequestParam boolean published) {
        return ResponseEntity.ok(ApiResponse.success(published ? "Announcement published" : "Announcement unpublished", service.setPublished(id, published)));
    }

    @DeleteMapping("/admin/announcements/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.ok(ApiResponse.success("Announcement deleted", null));
    }

    @GetMapping("/announcements/active")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<List<AnnouncementService.View>>> active(@AuthenticationPrincipal UserDetailsImpl user) {
        boolean citizen = user.getAuthorities().stream().anyMatch(a -> "ROLE_CITIZEN".equals(a.getAuthority()));
        return ResponseEntity.ok(ApiResponse.success(service.active(citizen ? Set.of("ALL", "CITIZENS") : Set.of("ALL", "STAFF"))));
    }
}
