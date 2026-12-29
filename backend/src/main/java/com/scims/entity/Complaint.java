package com.scims.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(name = "complaints")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Complaint {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, length = 255)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ComplaintStatus status = ComplaintStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority priority = Priority.MEDIUM;

    // GPS coordinates captured from the citizen's browser at submission time.
    // Null when the user denied location permission or browser lacked GPS.
    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    // Accuracy radius in metres (95th-percentile) from the Geolocation API.
    @Column(name = "gps_accuracy")
    private Double gpsAccuracy;

    // Where the coordinates came from: GPS (device reading), MANUAL (pin placed on the map) or
    // GPS_ADJUSTED (device reading that the citizen then moved). Null when there are no coordinates.
    @Column(name = "location_source", length = 20)
    private String locationSource;

    // When the GPS fix was taken (server time for manual pins). Null for rows created before V3.
    @Column(name = "location_captured_at")
    private LocalDateTime locationCapturedAt;

    @Column(name = "landmark", length = 150)
    private String landmark;

    /** Address details from reverse geocoding or search. Null when the provider did not return them; never invented. */
    @Column(name = "subcategory_id")
    private Long subcategoryId;

    @Column(name = "locality", length = 120)
    private String locality;

    @Column(name = "postal_code", length = 12)
    private String postalCode;

    @Column(name = "geocode_provider", length = 30)
    private String geocodeProvider;

    // Set by the retention/archival controls; archived complaints are hidden from operational lists, never deleted.
    @Column(name = "archived_at")
    private LocalDateTime archivedAt;

    // Optimistic locking: two staff editing the same complaint at once get a 409 instead of silently overwriting.
    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    // Denormalized from category.department at creation time so Sub Admin
    // queries can filter "WHERE department_id = ?" directly without a join
    // through category, and so a complaint's department assignment is
    // stable even if the category is later moved to a different department.
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department department;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_to")
    private User assignedTo;

    @Column(name = "admin_remarks", columnDefinition = "TEXT")
    private String adminRemarks;

    @OneToMany(mappedBy = "complaint", fetch = FetchType.LAZY,
               cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ComplaintImage> images;

    @OneToMany(mappedBy = "complaint", fetch = FetchType.LAZY,
               cascade = CascadeType.ALL, orphanRemoval = true)
    private List<StatusHistory> statusHistory;

    // ---- SLA / escalation / feedback (Flyway V2) ----
    @Column(name = "sla_due_at")
    private LocalDateTime slaDueAt;

    @Column(name = "escalation_level", nullable = false)
    private Integer escalationLevel;

    @Column(name = "sla_warned", nullable = false)
    private Boolean slaWarned;

    @Column(name = "duplicate_of_id")
    private Long duplicateOfId;

    @Column(name = "feedback_rating")
    private Integer feedbackRating;

    @Column(name = "feedback_comment", columnDefinition = "TEXT")
    private String feedbackComment;

    @Column(name = "reopen_count", nullable = false)
    private Integer reopenCount;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (status == null) status = ComplaintStatus.PENDING;
        if (priority == null) priority = Priority.MEDIUM;
        if (escalationLevel == null) escalationLevel = 0;
        if (slaWarned == null) slaWarned = false;
        if (reopenCount == null) reopenCount = 0;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
