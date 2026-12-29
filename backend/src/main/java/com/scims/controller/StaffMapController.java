package com.scims.controller;

import com.scims.dto.request.StatusUpdateRequest;
import com.scims.dto.response.ApiResponse;
import com.scims.dto.response.MapPointResponse;
import com.scims.exception.BadRequestException;
import com.scims.security.UserDetailsImpl;
import com.scims.service.AreaAnalyticsService;
import com.scims.service.AuditService;
import com.scims.service.ComplaintFilter;
import com.scims.service.ComplaintService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/**
 * Staff map, area analytics and bulk status updates. The Sub Admin variants take the department from the
 * authenticated principal only; a department id sent by a Sub Admin client is ignored.
 */
@RestController
@RequiredArgsConstructor
public class StaffMapController {
    private static final int MAX_BULK = 100;

    private final ComplaintService complaintService;
    private final AreaAnalyticsService analytics;
    private final AuditService auditService;

    @GetMapping("/admin/map/complaints")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<MapPointResponse.Page>> adminMap(
            @RequestParam(required = false) String status, @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) Long departmentId, @RequestParam(required = false) String priority,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String search, @RequestParam(defaultValue = "false") boolean archived,
            @RequestParam(defaultValue = "1000") int limit) {
        ComplaintFilter f = ComplaintFilter.parse(status, categoryId, departmentId, priority, from, to, search, archived, true);
        return ResponseEntity.ok(ApiResponse.success(complaintService.mapPoints(f, limit)));
    }

    @GetMapping("/subadmin/map/complaints")
    @PreAuthorize("hasRole('SUB_ADMIN')")
    public ResponseEntity<ApiResponse<MapPointResponse.Page>> subMap(
            @AuthenticationPrincipal UserDetailsImpl user,
            @RequestParam(required = false) String status, @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String search, @RequestParam(defaultValue = "false") boolean archived,
            @RequestParam(defaultValue = "1000") int limit) {
        Long dept = requireDepartment(user);
        ComplaintFilter f = ComplaintFilter.parse(status, categoryId, dept, priority, from, to, search, archived, true);
        return ResponseEntity.ok(ApiResponse.success(complaintService.mapPoints(f, limit)));
    }

    @GetMapping("/admin/analytics/areas")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<AreaAnalyticsService.StaffAreas>> adminAreas(
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success(analytics.staffAreas(from, to, departmentId)));
    }

    @GetMapping("/subadmin/analytics/areas")
    @PreAuthorize("hasRole('SUB_ADMIN')")
    public ResponseEntity<ApiResponse<AreaAnalyticsService.StaffAreas>> subAreas(
            @AuthenticationPrincipal UserDetailsImpl user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success(analytics.staffAreas(from, to, requireDepartment(user))));
    }

    // ---- bulk status update (each id goes through the normal, permission-checked updateStatus) ----
    public record BulkStatusRequest(List<Long> ids, String status, String remarks) {}
    public record BulkItem(Long id, boolean success, String message) {}
    public record BulkResult(int requested, int succeeded, List<BulkItem> items) {}

    @PatchMapping("/admin/complaints/bulk/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<BulkResult>> adminBulk(@RequestBody BulkStatusRequest body, @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success(bulk(body, user)));
    }

    @PatchMapping("/subadmin/complaints/bulk/status")
    @PreAuthorize("hasRole('SUB_ADMIN')")
    public ResponseEntity<ApiResponse<BulkResult>> subBulk(@RequestBody BulkStatusRequest body, @AuthenticationPrincipal UserDetailsImpl user) {
        requireDepartment(user);
        return ResponseEntity.ok(ApiResponse.success(bulk(body, user)));
    }

    // ---- bulk assignment (each id goes through the normal, permission-checked assignComplaint) ----
    public record BulkAssignRequest(List<Long> ids, Long assigneeId) {}

    @PatchMapping("/admin/complaints/bulk/assign")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<BulkResult>> adminBulkAssign(@RequestBody BulkAssignRequest body, @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success(bulkAssign(body, user)));
    }

    @PatchMapping("/subadmin/complaints/bulk/assign")
    @PreAuthorize("hasRole('SUB_ADMIN')")
    public ResponseEntity<ApiResponse<BulkResult>> subBulkAssign(@RequestBody BulkAssignRequest body, @AuthenticationPrincipal UserDetailsImpl user) {
        requireDepartment(user);
        return ResponseEntity.ok(ApiResponse.success(bulkAssign(body, user)));
    }

    private BulkResult bulkAssign(BulkAssignRequest body, UserDetailsImpl user) {
        if (body == null || body.ids() == null || body.ids().isEmpty()) throw new BadRequestException("Select at least one complaint");
        if (body.assigneeId() == null) throw new BadRequestException("Choose who to assign the complaints to");
        LinkedHashSet<Long> ids = new LinkedHashSet<>(body.ids());
        if (ids.size() > MAX_BULK) throw new BadRequestException("You can assign at most " + MAX_BULK + " complaints at once");
        List<BulkItem> items = new ArrayList<>();
        int ok = 0;
        for (Long id : ids) {
            try {
                complaintService.assignComplaint(id, body.assigneeId(), user.getId());
                items.add(new BulkItem(id, true, "Assigned"));
                ok++;
            } catch (com.scims.exception.BadRequestException | com.scims.exception.ResourceNotFoundException
                     | com.scims.exception.UnauthorizedException e) {
                items.add(new BulkItem(id, false, e.getMessage()));
            } catch (RuntimeException e) {
                items.add(new BulkItem(id, false, "Could not assign (changed by someone else?)"));
            }
        }
        auditService.record("BULK_ASSIGN", "COMPLAINT", null, null, "assignee=" + body.assigneeId() + " ok=" + ok + "/" + ids.size());
        return new BulkResult(ids.size(), ok, items);
    }

    /** Not @Transactional on purpose: every item commits or fails on its own, so one bad id never rolls back the rest. */
    private BulkResult bulk(BulkStatusRequest body, UserDetailsImpl user) {
        if (body == null || body.ids() == null || body.ids().isEmpty()) throw new BadRequestException("Select at least one complaint");
        if (body.status() == null || body.status().isBlank()) throw new BadRequestException("Choose a status");
        LinkedHashSet<Long> ids = new LinkedHashSet<>(body.ids());
        if (ids.size() > MAX_BULK) throw new BadRequestException("You can update at most " + MAX_BULK + " complaints at once");
        StatusUpdateRequest req = new StatusUpdateRequest();
        req.setStatus(body.status());
        req.setRemarks(body.remarks() == null || body.remarks().isBlank() ? "Bulk update" : body.remarks().trim());
        List<BulkItem> items = new ArrayList<>();
        int ok = 0;
        for (Long id : ids) {
            try {
                complaintService.updateStatus(id, req, user.getId());
                items.add(new BulkItem(id, true, "Updated"));
                ok++;
            } catch (com.scims.exception.BadRequestException | com.scims.exception.ResourceNotFoundException
                     | com.scims.exception.UnauthorizedException e) {
                items.add(new BulkItem(id, false, e.getMessage()));
            } catch (RuntimeException e) {
                items.add(new BulkItem(id, false, "Could not update (changed by someone else?)"));
            }
        }
        auditService.record("BULK_STATUS_UPDATE", "COMPLAINT", null, null, "status=" + body.status() + " ok=" + ok + "/" + ids.size());
        return new BulkResult(ids.size(), ok, items);
    }

    private static Long requireDepartment(UserDetailsImpl user) {
        if (user.getDepartmentId() == null) throw new BadRequestException("This Sub Admin account is not assigned to a department");
        return user.getDepartmentId();
    }
}
