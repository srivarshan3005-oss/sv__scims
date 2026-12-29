package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** Community announcement. Only Super Admins create/publish; readers see published, in-window rows for their audience. */
@Entity
@Table(name = "announcements")
@Getter @Setter @NoArgsConstructor
public class Announcement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 150) private String title;
    @Column(nullable = false, columnDefinition = "TEXT") private String body;
    @Column(nullable = false, length = 10) private String severity = "INFO";     // INFO | WARNING | URGENT
    @Column(nullable = false, length = 10) private String audience = "ALL";      // ALL | CITIZENS | STAFF
    @Column(nullable = false) private boolean published = false;
    @Column(name = "publish_at") private LocalDateTime publishAt;
    @Column(name = "expires_at") private LocalDateTime expiresAt;
    @Column(name = "created_by") private Long createdBy;
    @Column(name = "created_at", updatable = false) private LocalDateTime createdAt;
    @Column(name = "updated_at") private LocalDateTime updatedAt;

    @PrePersist protected void onCreate() { createdAt = LocalDateTime.now(); updatedAt = createdAt; }
    @PreUpdate protected void onUpdate() { updatedAt = LocalDateTime.now(); }
}
