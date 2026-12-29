package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** One saved, unsent complaint form per citizen (JSON text), so a draft follows the person across devices. */
@Entity
@Table(name = "complaint_drafts")
@Getter @Setter @NoArgsConstructor
public class ComplaintDraft {
    @Id @Column(name = "user_id") private Long userId;
    @Column(nullable = false, columnDefinition = "TEXT") private String payload;
    @Column(name = "updated_at", nullable = false) private LocalDateTime updatedAt;
    @PrePersist @PreUpdate protected void touch() { updatedAt = LocalDateTime.now(); }
}
