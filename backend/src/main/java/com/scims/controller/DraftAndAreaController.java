package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.DraftAndAreaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class DraftAndAreaController {
    private final DraftAndAreaService service;

    // ---- citizen drafts (SecurityConfig: /citizen/** requires ROLE_CITIZEN; the id comes from the token) ----

    @GetMapping("/citizen/complaint-draft")
    public ResponseEntity<ApiResponse<Map<String, String>>> getDraft(@AuthenticationPrincipal UserDetailsImpl me) {
        return ResponseEntity.ok(ApiResponse.success("OK", Map.of("payload", service.getDraft(me.getId()).orElse(""))));
    }

    @PutMapping("/citizen/complaint-draft")
    public ResponseEntity<ApiResponse<Void>> saveDraft(@AuthenticationPrincipal UserDetailsImpl me, @RequestBody Map<String, String> body) {
        service.saveDraft(me.getId(), body.get("payload"));
        return ResponseEntity.ok(ApiResponse.success("Draft saved", null));
    }

    @DeleteMapping("/citizen/complaint-draft")
    public ResponseEntity<ApiResponse<Void>> deleteDraft(@AuthenticationPrincipal UserDetailsImpl me) {
        service.deleteDraft(me.getId());
        return ResponseEntity.ok(ApiResponse.success("Draft deleted", null));
    }

    // ---- Super Admin: department service areas ----

    @GetMapping("/admin/departments/{id}/service-areas")
    public ResponseEntity<ApiResponse<List<DraftAndAreaService.AreaView>>> areas(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("OK", service.listAreas(id)));
    }

    @PostMapping("/admin/departments/{id}/service-areas")
    public ResponseEntity<ApiResponse<DraftAndAreaService.AreaView>> createArea(@PathVariable Long id, @RequestBody DraftAndAreaService.AreaInput in) {
        return ResponseEntity.ok(ApiResponse.success("Service area created", service.createArea(id, in)));
    }

    @PutMapping("/admin/service-areas/{areaId}")
    public ResponseEntity<ApiResponse<DraftAndAreaService.AreaView>> updateArea(@PathVariable Long areaId, @RequestBody DraftAndAreaService.AreaInput in) {
        return ResponseEntity.ok(ApiResponse.success("Service area updated", service.updateArea(areaId, in)));
    }

    @DeleteMapping("/admin/service-areas/{areaId}")
    public ResponseEntity<ApiResponse<Void>> deleteArea(@PathVariable Long areaId) {
        service.deleteArea(areaId);
        return ResponseEntity.ok(ApiResponse.success("Service area deleted", null));
    }

    @GetMapping("/admin/service-areas/suggest")
    public ResponseEntity<ApiResponse<List<DraftAndAreaService.Suggestion>>> suggest(@RequestParam double lat, @RequestParam double lng) {
        return ResponseEntity.ok(ApiResponse.success("OK", service.suggest(lat, lng)));
    }
}
