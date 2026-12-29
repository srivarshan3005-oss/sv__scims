package com.scims.controller;

import com.scims.dto.response.ApiResponse;
import com.scims.dto.response.PageResponse;
import com.scims.entity.AuditLog;
import com.scims.entity.Priority;
import com.scims.entity.SlaPolicy;
import com.scims.exception.BadRequestException;
import com.scims.repository.AuditLogRepository;
import com.scims.service.SlaService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Audit log (read-only) and SLA policy management. Super Admin only. */
@RestController
@RequestMapping("/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminSystemController {
    private final AuditLogRepository auditRepository;
    private final SlaService slaService;

    @GetMapping("/audit")
    public ResponseEntity<ApiResponse<PageResponse<AuditLog>>> audit(
            @RequestParam(required = false) String action, @RequestParam(required = false) String entityType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "25") int size) {
        LocalDateTime f = (from != null ? from : LocalDate.of(2000, 1, 1)).atStartOfDay();
        LocalDateTime t = (to != null ? to : LocalDate.now()).plusDays(1).atStartOfDay();
        String a = action == null || action.isBlank() ? null : action;
        String e = entityType == null || entityType.isBlank() ? null : entityType;
        return ResponseEntity.ok(ApiResponse.success(PageResponse.from(
                auditRepository.search(f, t, a, e, PageRequest.of(page, Math.min(Math.max(size, 1), 100))))));
    }

    @GetMapping("/sla-policies")
    public ResponseEntity<ApiResponse<List<SlaPolicy>>> policies() {
        return ResponseEntity.ok(ApiResponse.success(slaService.list()));
    }

    public record SlaRequest(Long departmentId, String priority, int resolutionHours, int warnBeforeHours,
                             boolean escalationEnabled, boolean active) {}

    @PutMapping("/sla-policies")
    public ResponseEntity<ApiResponse<SlaPolicy>> save(@RequestBody SlaRequest r) {
        Priority p;
        try { p = Priority.valueOf(String.valueOf(r.priority()).toUpperCase()); }
        catch (IllegalArgumentException ex) { throw new BadRequestException("Priority must be LOW, MEDIUM, HIGH or URGENT"); }
        return ResponseEntity.ok(ApiResponse.success("SLA policy saved",
                slaService.upsert(r.departmentId(), p, r.resolutionHours(), r.warnBeforeHours(), r.escalationEnabled(), r.active())));
    }

    @DeleteMapping("/sla-policies/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        slaService.delete(id);
        return ResponseEntity.ok(ApiResponse.success("SLA policy deleted", null));
    }
}
