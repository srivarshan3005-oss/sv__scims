package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.exception.BadRequestException;
import com.scims.service.RetentionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/admin/retention")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminRetentionController {
    private final RetentionService service;

    public record ArchiveBody(int olderThanDays, boolean confirm) {}
    public record ArchiveResult(int archived) {}

    @GetMapping("/preview")
    public ResponseEntity<ApiResponse<RetentionService.Preview>> preview(@RequestParam int olderThanDays) {
        return ResponseEntity.ok(ApiResponse.success(service.preview(olderThanDays)));
    }

    @PostMapping("/archive")
    public ResponseEntity<ApiResponse<ArchiveResult>> archive(@RequestBody ArchiveBody body) {
        if (!body.confirm()) throw new BadRequestException("Confirmation is required");
        return ResponseEntity.ok(ApiResponse.success("Complaints archived", new ArchiveResult(service.archive(body.olderThanDays()))));
    }

    @PostMapping("/restore/{id}")
    public ResponseEntity<ApiResponse<Void>> restore(@PathVariable Long id) {
        service.restore(id);
        return ResponseEntity.ok(ApiResponse.success("Complaint restored", null));
    }
}
