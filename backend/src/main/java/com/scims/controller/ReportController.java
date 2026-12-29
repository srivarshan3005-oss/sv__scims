package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.entity.EscalationEvent;
import com.scims.repository.EscalationEventRepository;
import com.scims.dto.response.PageResponse;
import com.scims.exception.BadRequestException;
import com.scims.security.UserDetailsImpl;
import com.scims.service.ReportCalculator;
import com.scims.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

/** Super Admin sees every department; a Sub Admin's department comes from the token, never from the request. */
@RestController
@RequiredArgsConstructor
public class ReportController {
    private final ReportService reportService;
    private final EscalationEventRepository escalationRepository;

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/reports/summary")
    public ResponseEntity<ApiResponse<ReportCalculator.Summary>> adminSummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long departmentId) {
        return ResponseEntity.ok(ApiResponse.success(reportService.summary(from, to, departmentId)));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/reports/extras")
    public ResponseEntity<ApiResponse<com.scims.service.ReportExtras.Extras>> adminExtras(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long departmentId) {
        return ResponseEntity.ok(ApiResponse.success(reportService.extras(from, to, departmentId)));
    }

    @PreAuthorize("hasRole('SUB_ADMIN')")
    @GetMapping("/subadmin/reports/extras")
    public ResponseEntity<ApiResponse<com.scims.service.ReportExtras.Extras>> subExtras(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success(reportService.extras(from, to, dept(user))));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping(value = "/admin/reports/complaints.csv", produces = "text/csv")
    public ResponseEntity<byte[]> adminCsv(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long departmentId) {
        return csv(reportService.csv(from, to, departmentId));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/reports/escalations")
    public ResponseEntity<ApiResponse<PageResponse<EscalationEvent>>> escalations(
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.success(PageResponse.from(
                escalationRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(page, Math.min(Math.max(size, 1), 100))))));
    }

    @PreAuthorize("hasRole('SUB_ADMIN')")
    @GetMapping("/subadmin/reports/summary")
    public ResponseEntity<ApiResponse<ReportCalculator.Summary>> subSummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success(reportService.summary(from, to, dept(user))));
    }

    @PreAuthorize("hasRole('SUB_ADMIN')")
    @GetMapping(value = "/subadmin/reports/complaints.csv", produces = "text/csv")
    public ResponseEntity<byte[]> subCsv(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @AuthenticationPrincipal UserDetailsImpl user) {
        return csv(reportService.csv(from, to, dept(user)));
    }

    private static Long dept(UserDetailsImpl u) {
        if (u.getDepartmentId() == null) throw new BadRequestException("This Sub Admin account is not assigned to a department");
        return u.getDepartmentId();
    }

    private static ResponseEntity<byte[]> csv(String body) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"scims-complaints.csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(("\uFEFF" + body).getBytes(StandardCharsets.UTF_8));
    }
}
