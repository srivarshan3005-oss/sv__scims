package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "surveys")
@Getter @Setter @NoArgsConstructor
public class Survey {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 150) private String title;
    @Column(columnDefinition = "TEXT") private String description;
    @Column(nullable = false, length = 10) private String status = "DRAFT";      // DRAFT | OPEN | CLOSED
    @Column(name = "closes_at") private LocalDateTime closesAt;
    @Column(name = "created_by") private Long createdBy;
    @Column(name = "created_at", updatable = false) private LocalDateTime createdAt;

    @PrePersist protected void onCreate() { createdAt = LocalDateTime.now(); }
}
