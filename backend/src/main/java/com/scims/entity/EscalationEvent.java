package com.scims.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "escalation_events")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class EscalationEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "complaint_id", nullable = false) private Long complaintId;
    @Column(nullable = false) private int level;
    @Column(nullable = false, length = 255) private String reason;
    @Column(name = "created_at", updatable = false) private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() { createdAt = LocalDateTime.now(); }
}
