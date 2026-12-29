package com.scims.controller;

import com.scims.dto.request.ComplaintRequest;
import com.scims.dto.response.*;
import com.scims.security.UserDetailsImpl;
import com.scims.service.ComplaintService;
import com.scims.service.DuplicateDetectionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/citizen/complaints")
@PreAuthorize("hasRole('CITIZEN')")
@RequiredArgsConstructor
public class CitizenComplaintController {

    private final ComplaintService complaintService;
    private final DuplicateDetectionService duplicateService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ComplaintResponse>> createComplaint(
            @Valid @RequestPart("complaint") ComplaintRequest request,
            @RequestPart(value = "image", required = false) MultipartFile image,
            @AuthenticationPrincipal UserDetailsImpl user) {
        ComplaintResponse response = complaintService.createComplaint(request, image, user.getId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Complaint submitted successfully", response));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<ComplaintResponse>>> getMyComplaints(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal UserDetailsImpl user) {
        PageResponse<ComplaintResponse> response =
                complaintService.getComplaintsByUser(user.getId(), page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Own complaints with coordinates, for the citizen's map. Ownership comes from the token, not a parameter. */
    @GetMapping("/map")
    public ResponseEntity<ApiResponse<com.scims.dto.response.MapPointResponse.Page>> myMap(
            @RequestParam(defaultValue = "500") int limit,
            @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success(complaintService.citizenMapPoints(user.getId(), limit)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ComplaintResponse>> getComplaint(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl user) {
        ComplaintResponse response = complaintService.getComplaintById(id, user.getId(), "ROLE_CITIZEN");
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteComplaint(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl user) {
        complaintService.deleteComplaint(id, user.getId(), "ROLE_CITIZEN");
        return ResponseEntity.ok(ApiResponse.success("Complaint deleted", null));
    }

    public record ReasonRequest(String reason) {}
    public record FeedbackRequest(int rating, String comment) {}
    public record SimilarRequest(Long categoryId, String title, String location, Double latitude, Double longitude) {}

    @PatchMapping("/{id}/reopen")
    public ResponseEntity<ApiResponse<ComplaintResponse>> reopen(@PathVariable Long id, @RequestBody ReasonRequest body,
            @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success("Complaint reopened", complaintService.reopenComplaint(id, body.reason(), user.getId())));
    }

    @PatchMapping("/{id}/confirm")
    public ResponseEntity<ApiResponse<ComplaintResponse>> confirm(@PathVariable Long id, @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success("Resolution confirmed", complaintService.confirmResolution(id, user.getId())));
    }

    @PostMapping("/{id}/feedback")
    public ResponseEntity<ApiResponse<ComplaintResponse>> feedback(@PathVariable Long id, @RequestBody FeedbackRequest body,
            @AuthenticationPrincipal UserDetailsImpl user) {
        return ResponseEntity.ok(ApiResponse.success("Thank you for your feedback", complaintService.submitFeedback(id, body.rating(), body.comment(), user.getId())));
    }

    /** Privacy-safe duplicate hints (no titles or reporter details of other people's complaints). */
    @PostMapping("/similar")
    public ResponseEntity<ApiResponse<java.util.List<DuplicateDetectionService.Match>>> similar(@RequestBody SimilarRequest body) {
        if (body.categoryId() == null) throw new com.scims.exception.BadRequestException("categoryId is required");
        return ResponseEntity.ok(ApiResponse.success(duplicateService.findSimilar(body.categoryId(), body.title(), body.location(),
                body.latitude(), body.longitude(), null, false, DuplicateDetectionService.SUGGEST_THRESHOLD)));
    }
}
