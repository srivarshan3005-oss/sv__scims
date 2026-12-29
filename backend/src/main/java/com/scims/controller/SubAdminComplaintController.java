package com.scims.controller;

import com.scims.dto.request.StatusUpdateRequest;
import com.scims.dto.response.*;
import com.scims.exception.BadRequestException;
import com.scims.security.UserDetailsImpl;
import com.scims.service.ComplaintService;
import com.scims.service.DuplicateDetectionService;
import com.scims.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Complaint management scoped to the logged-in Sub Admin's own department.
 * A Sub Admin can view and update the status of complaints in their
 * department, but cannot see or touch complaints belonging to any other
 * department — every query here is filtered by user.departmentId taken
 * from the JWT principal, never from a client-supplied value.
 */
@RestController
@RequestMapping("/subadmin")
@PreAuthorize("hasRole('SUB_ADMIN')")
@RequiredArgsConstructor
public class SubAdminComplaintController {

    private final ComplaintService complaintService;
    private final UserService userService;
    private final com.scims.repository.UserRepository userRepository;
    private final DuplicateDetectionService duplicateService;

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<DashboardResponse>> getDashboard(
            @AuthenticationPrincipal UserDetailsImpl user) {
        Long departmentId = requireDepartment(user);
        return ResponseEntity.ok(ApiResponse.success(userService.getSubAdminDashboard(departmentId)));
    }

    @GetMapping("/complaints")
    public ResponseEntity<ApiResponse<PageResponse<ComplaintResponse>>> getDepartmentComplaints(
            @AuthenticationPrincipal UserDetailsImpl user,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate from,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate to,
            @RequestParam(defaultValue = "false") boolean archived,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        Long departmentId = requireDepartment(user);   // from the principal, never from the request
        PageResponse<ComplaintResponse> response = complaintService.searchComplaints(
                com.scims.service.ComplaintFilter.parse(status, categoryId, departmentId, priority, from, to, search, archived, false), page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/complaints/{id}")
    public ResponseEntity<ApiResponse<ComplaintResponse>> getComplaint(
            @PathVariable Long id, @AuthenticationPrincipal UserDetailsImpl user) {
        ComplaintResponse response = complaintService.getComplaintById(id, user.getId(), "ROLE_SUB_ADMIN");
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PatchMapping("/complaints/{id}/status")
    public ResponseEntity<ApiResponse<ComplaintResponse>> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody StatusUpdateRequest request,
            @AuthenticationPrincipal UserDetailsImpl user) {
        // updateStatus() itself re-checks the department match server-side,
        // this call just supplies the Sub Admin's own id as the actor.
        ComplaintResponse response = complaintService.updateStatus(id, request, user.getId());
        return ResponseEntity.ok(ApiResponse.success("Status updated successfully", response));
    }

    public record AssignRequest(Long assigneeId) {}
    public record TeamMember(Long id, String fullName) {}

    @PatchMapping("/complaints/{id}/assign")
    public ResponseEntity<ApiResponse<ComplaintResponse>> assign(@PathVariable Long id, @RequestBody AssignRequest body,
            @AuthenticationPrincipal UserDetailsImpl user) {
        if (body.assigneeId() == null) throw new BadRequestException("assigneeId is required");
        return ResponseEntity.ok(ApiResponse.success("Complaint assigned", complaintService.assignComplaint(id, body.assigneeId(), user.getId())));
    }

    @GetMapping("/team")
    public ResponseEntity<ApiResponse<java.util.List<TeamMember>>> team(@AuthenticationPrincipal UserDetailsImpl user) {
        Long dept = requireDepartment(user);
        return ResponseEntity.ok(ApiResponse.success(userRepository.findActiveSubAdminsByDepartment(dept).stream()
                .map(u -> new TeamMember(u.getId(), u.getFullName())).collect(java.util.stream.Collectors.toList())));
    }

    @GetMapping("/complaints/{id}/similar")
    public ResponseEntity<ApiResponse<java.util.List<DuplicateDetectionService.Match>>> similar(@PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl user) {
        ComplaintResponse c = complaintService.getComplaintById(id, user.getId(), "ROLE_SUB_ADMIN"); // enforces department
        return ResponseEntity.ok(ApiResponse.success(duplicateService.findSimilar(c.getCategoryId(), c.getTitle(), c.getLocation(),
                c.getLatitude(), c.getLongitude(), id, true, DuplicateDetectionService.SUGGEST_THRESHOLD).stream()
                .collect(java.util.stream.Collectors.toList())));
    }

    private Long requireDepartment(UserDetailsImpl user) {
        if (user.getDepartmentId() == null) {
            throw new BadRequestException("This Sub Admin account is not assigned to a department");
        }
        return user.getDepartmentId();
    }
}
