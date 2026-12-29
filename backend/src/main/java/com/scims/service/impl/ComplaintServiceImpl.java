package com.scims.service.impl;

import com.scims.dto.request.ComplaintRequest;
import com.scims.dto.request.StatusUpdateRequest;
import com.scims.dto.response.*;
import com.scims.entity.*;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.exception.UnauthorizedException;
import com.scims.repository.*;
import com.scims.service.ComplaintFilter;
import com.scims.service.ComplaintService;
import com.scims.service.FileUploadService;
import com.scims.service.NotificationService;
import com.scims.service.AuditService;
import com.scims.service.SlaService;
import com.scims.service.DuplicateDetectionService;
import com.scims.util.GeoValidator;
import com.scims.util.Paging;
import com.scims.util.ReferenceNumbers;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ComplaintServiceImpl implements ComplaintService {

    private final ComplaintRepository complaintRepository;
    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final ComplaintImageRepository complaintImageRepository;
    private final FileUploadService fileUploadService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final SlaService slaService;
    private final DuplicateDetectionService duplicateService;
    private final com.scims.service.SubcategoryService subcategoryService;

    private static final int REOPEN_WINDOW_DAYS = 14;

    @Override
    @Transactional
    public ComplaintResponse createComplaint(ComplaintRequest request,
                                              MultipartFile image, Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));
        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Category", request.getCategoryId()));

        Priority priority;
        try {
            priority = Priority.valueOf(request.getPriority().toUpperCase());
        } catch (Exception e) {
            priority = Priority.MEDIUM;
        }

        // Never trust browser coordinates: pairing, ranges, "0,0", accuracy and provenance are re-checked here.
        GeoValidator.Result geo;
        try {
            geo = GeoValidator.validate(request.getLatitude(), request.getLongitude(), request.getGpsAccuracy(),
                    request.getLocationSource(), request.getLocationCapturedAt(), java.time.Instant.now());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException(e.getMessage());
        }
        String landmark = request.getLandmark() == null || request.getLandmark().isBlank() ? null : request.getLandmark().trim();

        Complaint complaint = Complaint.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .location(request.getLocation())
                .status(ComplaintStatus.PENDING)
                .priority(priority)
                .user(user)
                .category(category)
                .subcategoryId(subcategoryService.requireValid(request.getSubcategoryId(), category.getId()))
                // Auto-route to whichever department currently owns this
                // category. Denormalized onto the complaint so it stays
                // fixed even if the category is moved to another
                // department later, and so Sub Admin queries can filter
                // directly on complaint.department_id.
                .department(category.getDepartment())
                // Validated location; all null when the citizen supplied no coordinates (no fallback is ever invented)
                .latitude(geo.latitude())
                .longitude(geo.longitude())
                .gpsAccuracy(geo.accuracyMetres())
                .locationSource(geo.source())
                .locationCapturedAt(geo.capturedAt())
                .landmark(landmark)
                .locality(blankToNull(request.getLocality(), 120))
                .postalCode(blankToNull(request.getPostalCode(), 12))
                .geocodeProvider(blankToNull(request.getGeocodeProvider(), 30))
                .build();

        Long deptId = category.getDepartment() != null ? category.getDepartment().getId() : null;
        complaint.setSlaDueAt(slaService.computeDueDate(deptId, priority, LocalDateTime.now()));
        complaint.setDuplicateOfId(duplicateService.likelyDuplicateOf(category.getId(), request.getTitle(),
                request.getLocation(), geo.latitude(), geo.longitude()));

        Complaint saved = complaintRepository.save(complaint);

        // Save uploaded image if present
        if (image != null && !image.isEmpty()) {
            String imagePath = fileUploadService.uploadImage(image, "complaints");
            ComplaintImage ci = ComplaintImage.builder()
                    .complaint(saved)
                    .imagePath(imagePath)
                    .originalName(image.getOriginalFilename())
                    .build();
            complaintImageRepository.save(ci);
        }

        // Record initial status history
        StatusHistory history = StatusHistory.builder()
                .complaint(saved)
                .oldStatus(null)
                .newStatus(ComplaintStatus.PENDING.name())
                .changedBy(user)
                .remarks("Complaint submitted by citizen")
                .build();
        statusHistoryRepository.save(history);

        String ref = ReferenceNumbers.of(saved.getId(), saved.getCreatedAt());
        notificationService.notifyDepartment(deptId, NotificationService.SUBMITTED,
                "New complaint " + ref, saved.getTitle(), saved.getId());
        notificationService.notifyUser(userId, NotificationService.SUBMITTED,
                "Complaint received", "Your complaint " + ref + " was submitted. Keep this reference to track it.", saved.getId());
        auditService.record("COMPLAINT_CREATED", "COMPLAINT", saved.getId(), null,
                "category=" + category.getName() + " priority=" + priority);

        return mapToResponse(saved, false);
    }

    @Override
    @Transactional(readOnly = true)
    public ComplaintResponse getComplaintById(Long id, Long requestingUserId, String role) {
        Complaint complaint = complaintRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint", id));
        // Citizens can only view their own complaints
        if ("ROLE_CITIZEN".equals(role) &&
                !complaint.getUser().getId().equals(requestingUserId)) {
            throw new ResourceNotFoundException("Complaint", id);   // 404, not 403: ids must not be probeable
        }
        // Sub Admins can only view complaints routed to their own department
        if ("ROLE_SUB_ADMIN".equals(role)) {
            User subAdmin = userRepository.findById(requestingUserId)
                    .orElseThrow(() -> new ResourceNotFoundException("User", requestingUserId));
            Long subAdminDeptId = subAdmin.getDepartment() != null ? subAdmin.getDepartment().getId() : null;
            Long complaintDeptId = complaint.getDepartment() != null ? complaint.getDepartment().getId() : null;
            if (subAdminDeptId == null || !subAdminDeptId.equals(complaintDeptId)) {
                throw new ResourceNotFoundException("Complaint", id);
            }
        }
        return mapToResponse(complaint, !"ROLE_CITIZEN".equals(role));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ComplaintResponse> getComplaintsByUser(Long userId,
                                                                int page, int size) {
        Pageable pageable = Paging.of(page, size, Sort.by("createdAt").descending());
        Page<Complaint> complaints = complaintRepository.findByUserId(userId, pageable);
        return PageResponse.from(complaints.map(c -> mapToResponse(c, false)));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ComplaintResponse> getAllComplaints(String status, Long categoryId,
                                                            String search, int page, int size) {
        return searchComplaints(ComplaintFilter.parse(status, categoryId, null, null, null, null, search, false, false), page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ComplaintResponse> getComplaintsByDepartment(Long departmentId, String status,
                                                            Long categoryId, String search,
                                                            int page, int size) {
        return searchComplaints(ComplaintFilter.parse(status, categoryId, departmentId, null, null, null, search, false, false), page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ComplaintResponse> searchComplaints(ComplaintFilter filter, int page, int size) {
        Pageable pageable = Paging.of(page, size, Sort.by("createdAt").descending());
        Page<Complaint> complaints = complaintRepository.findAll(ComplaintSpecs.of(filter), pageable);
        return PageResponse.from(complaints.map(this::mapToResponse));
    }

    private static final int MAP_MAX_POINTS = 2000;

    @Override
    @Transactional(readOnly = true)
    public MapPointResponse.Page mapPoints(ComplaintFilter f, int limit) {
        int lim = Math.min(Math.max(limit, 1), MAP_MAX_POINTS);
        ComplaintFilter geo = new ComplaintFilter(f.status(), f.categoryId(), f.departmentId(), f.priority(),
                f.createdFrom(), f.createdBefore(), f.search(), f.archived(), true);
        List<Complaint> rows = complaintRepository.findAll(ComplaintSpecs.of(geo),
                PageRequest.of(0, lim + 1, Sort.by(Sort.Direction.DESC, "createdAt"))).getContent();
        return toMapPage(rows, lim);
    }

    /** A citizen's own complaints that have coordinates. The owner id comes from the principal, never from the client. */
    @Override
    @Transactional(readOnly = true)
    public MapPointResponse.Page citizenMapPoints(Long citizenId, int limit) {
        int lim = Math.min(Math.max(limit, 1), MAP_MAX_POINTS);
        ComplaintFilter geo = new ComplaintFilter(null, null, null, null, null, null, null, false, true);
        org.springframework.data.jpa.domain.Specification<Complaint> spec = ComplaintSpecs.of(geo)
                .and((root, q, cb) -> cb.equal(root.get("user").get("id"), citizenId));
        List<Complaint> rows = complaintRepository.findAll(spec,
                PageRequest.of(0, lim + 1, Sort.by(Sort.Direction.DESC, "createdAt"))).getContent();
        return toMapPage(rows, lim);
    }

    private MapPointResponse.Page toMapPage(List<Complaint> rows, int lim) {
        boolean truncated = rows.size() > lim;
        LocalDateTime now = LocalDateTime.now();
        List<MapPointResponse> points = rows.stream().limit(lim).map(c -> new MapPointResponse(
                c.getId(), ReferenceNumbers.of(c.getId(), c.getCreatedAt()), c.getTitle(), c.getStatus().name(),
                c.getPriority().name(), c.getCategory().getName(),
                c.getDepartment() != null ? c.getDepartment().getId() : null,
                c.getDepartment() != null ? c.getDepartment().getName() : null,
                c.getLocation(), c.getLandmark(), c.getLatitude(), c.getLongitude(), c.getGpsAccuracy(),
                c.getLocationSource(), c.getCreatedAt(),
                c.getSlaDueAt() != null && c.getSlaDueAt().isBefore(now) && ComplaintLifecycle.isOpen(c.getStatus())))
                .collect(Collectors.toList());
        return new MapPointResponse.Page(points, lim, truncated);
    }

    @Override
    @Transactional
    public ComplaintResponse updateStatus(Long complaintId,
                                           StatusUpdateRequest request,
                                           Long adminId) {
        Complaint complaint = complaintRepository.findById(complaintId)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint", complaintId));
        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("Admin User", adminId));

        // Sub Admins may only update complaints in their own department.
        // Super Admin (ROLE_ADMIN) has a null department and bypasses this.
        if ("ROLE_SUB_ADMIN".equals(admin.getRole().getName())) {
            Long adminDeptId = admin.getDepartment() != null ? admin.getDepartment().getId() : null;
            Long complaintDeptId = complaint.getDepartment() != null ? complaint.getDepartment().getId() : null;
            if (adminDeptId == null || !adminDeptId.equals(complaintDeptId)) {
                throw new ResourceNotFoundException("Complaint", complaintId);
            }
        }

        ComplaintStatus newStatus;
        try {
            newStatus = ComplaintStatus.valueOf(request.getStatus().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid status value: " + request.getStatus() +
                    ". Valid values: PENDING, IN_PROGRESS, RESOLVED, REJECTED, CLOSED");
        }

        if (!ComplaintLifecycle.isAllowed(complaint.getStatus(), newStatus)) {
            throw new BadRequestException("Cannot change status from " + complaint.getStatus() + " to " + newStatus);
        }

        String oldStatus = complaint.getStatus().name();
        complaint.setStatus(newStatus);
        if (request.getRemarks() != null && !request.getRemarks().isBlank()) {
            complaint.setAdminRemarks(request.getRemarks());
        }
        if (newStatus == ComplaintStatus.RESOLVED) {
            complaint.setResolvedAt(LocalDateTime.now());
        }
        complaintRepository.save(complaint);

        // Record status change in history
        StatusHistory history = StatusHistory.builder()
                .complaint(complaint)
                .oldStatus(oldStatus)
                .newStatus(newStatus.name())
                .changedBy(admin)
                .remarks(request.getRemarks())
                .build();
        statusHistoryRepository.save(history);

        String ref = ReferenceNumbers.of(complaint.getId(), complaint.getCreatedAt());
        boolean resolved = newStatus == ComplaintStatus.RESOLVED;
        notificationService.notifyUser(complaint.getUser().getId(),
                resolved ? NotificationService.RESOLVED : NotificationService.STATUS,
                resolved ? "Your complaint was resolved" : "Complaint status updated",
                ref + ": " + oldStatus + " \u2192 " + newStatus + (resolved ? ". Please confirm or reopen." : ""),
                complaint.getId());
        auditService.record("COMPLAINT_STATUS_CHANGED", "COMPLAINT", complaint.getId(), oldStatus, newStatus.name());

        return mapToResponse(complaint);
    }

    @Override
    @Transactional
    public ComplaintResponse assignComplaint(Long complaintId, Long assigneeId, Long actorId) {
        Complaint complaint = complaintRepository.findById(complaintId)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint", complaintId));
        User actor = userRepository.findById(actorId)
                .orElseThrow(() -> new ResourceNotFoundException("User", actorId));
        User assignee = userRepository.findById(assigneeId)
                .orElseThrow(() -> new ResourceNotFoundException("User", assigneeId));
        Long compDept = complaint.getDepartment() != null ? complaint.getDepartment().getId() : null;
        boolean actorAdmin = "ROLE_ADMIN".equals(actor.getRole().getName());
        Long actorDept = actor.getDepartment() != null ? actor.getDepartment().getId() : null;
        if (!actorAdmin && (actorDept == null || !actorDept.equals(compDept))) {
            throw new ResourceNotFoundException("Complaint", complaintId);
        }
        Long assigneeDept = assignee.getDepartment() != null ? assignee.getDepartment().getId() : null;
        if (!"ROLE_SUB_ADMIN".equals(assignee.getRole().getName()) || assigneeDept == null || !assigneeDept.equals(compDept)) {
            throw new BadRequestException("Complaints can only be assigned to a Sub Admin of the same department");
        }
        if (Boolean.FALSE.equals(assignee.getIsActive())) {
            throw new BadRequestException("Complaints cannot be assigned to a deactivated account");
        }
        String old = complaint.getAssignedTo() != null ? complaint.getAssignedTo().getEmail() : null;
        complaint.setAssignedTo(assignee);
        complaintRepository.save(complaint);
        String ref = ReferenceNumbers.of(complaint.getId(), complaint.getCreatedAt());
        notificationService.notifyUser(assignee.getId(), NotificationService.ASSIGNED,
                "Complaint assigned to you", ref + ": " + complaint.getTitle(), complaint.getId());
        notificationService.notifyUser(complaint.getUser().getId(), NotificationService.ASSIGNED,
                "Your complaint was assigned", ref + " is now being handled by " + assignee.getFullName() + ".", complaint.getId());
        auditService.record("COMPLAINT_ASSIGNED", "COMPLAINT", complaintId, old, assignee.getEmail());
        return mapToResponse(complaint);
    }

    @Override
    @Transactional
    public ComplaintResponse reopenComplaint(Long complaintId, String reason, Long citizenId) {
        Complaint c = ownedBy(complaintId, citizenId);
        if (c.getStatus() != ComplaintStatus.RESOLVED && c.getStatus() != ComplaintStatus.CLOSED) {
            throw new BadRequestException("Only resolved or closed complaints can be reopened");
        }
        LocalDateTime since = c.getResolvedAt() != null ? c.getResolvedAt() : c.getUpdatedAt();
        if (since != null && since.plusDays(REOPEN_WINDOW_DAYS).isBefore(LocalDateTime.now())) {
            throw new BadRequestException("The reopening window of " + REOPEN_WINDOW_DAYS + " days has passed. Please submit a new complaint.");
        }
        if (reason == null || reason.isBlank()) throw new BadRequestException("Please explain why the issue is not resolved");
        String old = c.getStatus().name();
        c.setStatus(ComplaintStatus.PENDING);
        c.setResolvedAt(null);
        c.setReopenCount(c.getReopenCount() == null ? 1 : c.getReopenCount() + 1);
        c.setEscalationLevel(0);
        c.setSlaWarned(false);
        c.setSlaDueAt(slaService.computeDueDate(c.getDepartment() != null ? c.getDepartment().getId() : null, c.getPriority(), LocalDateTime.now()));
        complaintRepository.save(c);
        statusHistoryRepository.save(StatusHistory.builder().complaint(c).oldStatus(old)
                .newStatus(ComplaintStatus.PENDING.name()).changedBy(c.getUser())
                .remarks("Reopened by citizen: " + reason).build());
        String ref = ReferenceNumbers.of(c.getId(), c.getCreatedAt());
        notificationService.notifyDepartment(c.getDepartment() != null ? c.getDepartment().getId() : null,
                NotificationService.REOPENED, "Complaint reopened " + ref, reason, c.getId());
        auditService.record("COMPLAINT_REOPENED", "COMPLAINT", c.getId(), old, "PENDING");
        return mapToResponse(c, false);
    }

    @Override
    @Transactional
    public ComplaintResponse confirmResolution(Long complaintId, Long citizenId) {
        Complaint c = ownedBy(complaintId, citizenId);
        if (c.getStatus() != ComplaintStatus.RESOLVED) throw new BadRequestException("Only resolved complaints can be confirmed");
        c.setStatus(ComplaintStatus.CLOSED);
        complaintRepository.save(c);
        statusHistoryRepository.save(StatusHistory.builder().complaint(c).oldStatus("RESOLVED")
                .newStatus("CLOSED").changedBy(c.getUser()).remarks("Resolution confirmed by citizen").build());
        auditService.record("COMPLAINT_CONFIRMED", "COMPLAINT", c.getId(), "RESOLVED", "CLOSED");
        return mapToResponse(c, false);
    }

    @Override
    @Transactional
    public ComplaintResponse submitFeedback(Long complaintId, int rating, String comment, Long citizenId) {
        Complaint c = ownedBy(complaintId, citizenId);
        if (c.getStatus() != ComplaintStatus.RESOLVED && c.getStatus() != ComplaintStatus.CLOSED) {
            throw new BadRequestException("Feedback can be given once a complaint is resolved");
        }
        if (rating < 1 || rating > 5) throw new BadRequestException("Rating must be between 1 and 5");
        c.setFeedbackRating(rating);
        c.setFeedbackComment(comment != null && comment.length() > 1000 ? comment.substring(0, 1000) : comment);
        complaintRepository.save(c);
        return mapToResponse(c, false);
    }

    private Complaint ownedBy(Long complaintId, Long citizenId) {
        Complaint c = complaintRepository.findById(complaintId)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint", complaintId));
        if (!c.getUser().getId().equals(citizenId)) {
            throw new ResourceNotFoundException("Complaint", complaintId);
        }
        return c;
    }

    @Override
    @Transactional
    public void deleteComplaint(Long complaintId, Long userId, String role) {
        Complaint complaint = complaintRepository.findById(complaintId)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint", complaintId));

        // Citizens can only delete their own complaints
        if ("ROLE_CITIZEN".equals(role) &&
                !complaint.getUser().getId().equals(userId)) {
            throw new ResourceNotFoundException("Complaint", complaintId);
        }
        // Citizens can only delete PENDING complaints
        if ("ROLE_CITIZEN".equals(role) &&
                complaint.getStatus() != ComplaintStatus.PENDING) {
            throw new BadRequestException(
                    "Only PENDING complaints can be deleted. " +
                    "Current status: " + complaint.getStatus());
        }

        // Clean up uploaded images from disk
        List<ComplaintImage> images = complaintImageRepository
                .findByComplaintId(complaintId);
        images.forEach(img -> fileUploadService.deleteFile(img.getImagePath()));

        complaintRepository.delete(complaint);
        auditService.record("COMPLAINT_DELETED", "COMPLAINT", complaintId, complaint.getStatus().name(), null);
        log.info("Complaint #{} deleted by user #{} (role: {})",
                complaintId, userId, role);
    }

    /**
     * Maps a Complaint entity to its response DTO.
     * Fetches images and status history via dedicated repository calls
     * (not through lazy collections) to avoid LazyInitializationException.
     */
    private ComplaintResponse mapToResponse(Complaint c) { return mapToResponse(c, true); }

    private ComplaintResponse mapToResponse(Complaint c, boolean staff) {
        // Fetch images
        List<ComplaintImage> images = complaintImageRepository
                .findByComplaintId(c.getId());
        List<String> imageUrls = images.stream()
                .map(img -> "/files/complaints/" + img.getId())
                .collect(Collectors.toList());

        // Fetch status history in chronological order
        List<StatusHistory> history = statusHistoryRepository
                .findByComplaintIdOrderByChangedAtAsc(c.getId());
        List<StatusHistoryResponse> historyResponses = history.stream()
                .map(h -> StatusHistoryResponse.builder()
                        .id(h.getId())
                        .oldStatus(h.getOldStatus())
                        .newStatus(h.getNewStatus())
                        .changedBy(h.getChangedBy().getFullName())
                        .remarks(h.getRemarks())
                        .changedAt(h.getChangedAt())
                        .build())
                .collect(Collectors.toList());

        return ComplaintResponse.builder()
                .id(c.getId())
                .title(c.getTitle())
                .description(c.getDescription())
                .location(c.getLocation())
                .status(c.getStatus().name())
                .priority(c.getPriority().name())
                .categoryId(c.getCategory().getId())
                .categoryName(c.getCategory().getName())
                .departmentId(c.getDepartment() != null ? c.getDepartment().getId() : null)
                .departmentName(c.getDepartment() != null ? c.getDepartment().getName() : null)
                .userId(c.getUser().getId())
                .userName(c.getUser().getFullName())
                .userEmail(c.getUser().getEmail())
                .adminRemarks(c.getAdminRemarks())
                .imageUrls(imageUrls)
                .statusHistory(historyResponses)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .resolvedAt(c.getResolvedAt())
                // GPS fields
                .latitude(c.getLatitude())
                .longitude(c.getLongitude())
                .gpsAccuracy(c.getGpsAccuracy())
                .locationSource(c.getLocationSource())
                .locationCapturedAt(c.getLocationCapturedAt())
                .landmark(c.getLandmark())
                .subcategoryId(c.getSubcategoryId())
                .subcategoryName(subcategoryService.nameOf(c.getSubcategoryId()))
                .locality(c.getLocality())
                .postalCode(c.getPostalCode())
                .archivedAt(staff ? c.getArchivedAt() : null)
                .referenceNumber(ReferenceNumbers.of(c.getId(), c.getCreatedAt()))
                .slaDueAt(c.getSlaDueAt())
                .escalationLevel(c.getEscalationLevel())
                .overdue(c.getSlaDueAt() != null && c.getSlaDueAt().isBefore(LocalDateTime.now())
                        && ComplaintLifecycle.isOpen(c.getStatus()))
                .assignedToId(c.getAssignedTo() != null ? c.getAssignedTo().getId() : null)
                .assignedToName(c.getAssignedTo() != null ? c.getAssignedTo().getFullName() : null)
                .feedbackRating(c.getFeedbackRating())
                .feedbackComment(c.getFeedbackComment())
                .reopenCount(c.getReopenCount())
                .duplicateOfId(staff ? c.getDuplicateOfId() : null)
                .build();
    }

    private static String blankToNull(String v, int max) {
        if (v == null || v.isBlank()) return null;
        String t = v.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }
}
