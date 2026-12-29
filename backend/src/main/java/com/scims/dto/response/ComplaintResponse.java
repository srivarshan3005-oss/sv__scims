package com.scims.dto.response;

import lombok.*;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ComplaintResponse {
    private Long id;
    private String title;
    private String description;
    private String location;
    private String status;
    private String priority;
    private String categoryName;
    private Long categoryId;
    private Long departmentId;
    private String departmentName;
    private Long userId;
    private String userName;
    private String userEmail;
    private String adminRemarks;
    private List<String> imageUrls;
    private List<StatusHistoryResponse> statusHistory;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private LocalDateTime resolvedAt;

    // GPS location captured at submission time (may be null if permission denied)
    private Double latitude;
    private Double longitude;
    private Double gpsAccuracy;
    private String locationSource;            // GPS | MANUAL | GPS_ADJUSTED | null
    private LocalDateTime locationCapturedAt;
    private String landmark;
    private Long subcategoryId;
    private String subcategoryName;
    private String locality;
    private String postalCode;
    private LocalDateTime archivedAt;

    // Reference, SLA, assignment, feedback
    private String referenceNumber;
    private LocalDateTime slaDueAt;
    private Integer escalationLevel;
    private boolean overdue;
    private Long assignedToId;
    private String assignedToName;
    private Integer feedbackRating;
    private String feedbackComment;
    private Integer reopenCount;
    private Long duplicateOfId; // staff only; null for citizens
}
