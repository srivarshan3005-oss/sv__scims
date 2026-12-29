package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.dto.response.PageResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.StaffInsightService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class StaffInsightController {
    private final StaffInsightService insights;

    /** Super Admin only (/admin/**): every Sub Admin with open, overdue and recently resolved counts. */
    @GetMapping("/admin/staff/workload")
    public ResponseEntity<ApiResponse<List<StaffInsightService.Workload>>> workload() {
        return ResponseEntity.ok(ApiResponse.success("OK", insights.workload(LocalDateTime.now())));
    }

    @GetMapping("/admin/staff/{id}/activity")
    public ResponseEntity<ApiResponse<PageResponse<StaffInsightService.Activity>>> activity(
            @PathVariable Long id, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return ResponseEntity.ok(ApiResponse.success("OK", PageResponse.from(insights.activity(id, page, size))));
    }

    /** A Sub Admin sees only their own history; the id comes from the token. */
    @GetMapping("/subadmin/my-activity")
    public ResponseEntity<ApiResponse<PageResponse<StaffInsightService.Activity>>> mine(
            @AuthenticationPrincipal UserDetailsImpl me, @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        return ResponseEntity.ok(ApiResponse.success("OK", PageResponse.from(insights.activity(me.getId(), page, size))));
    }
}
