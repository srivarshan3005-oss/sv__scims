package com.scims.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Immutable;
import java.time.LocalDateTime;

/** Append-only: @Immutable makes Hibernate refuse updates; the repository exposes no delete. */
@Entity
@Immutable
@Table(name = "audit_logs")
@Getter @NoArgsConstructor @AllArgsConstructor @Builder
public class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "actor_id") private Long actorId;
    @Column(name = "actor_email", length = 150) private String actorEmail;
    @Column(nullable = false, length = 60) private String action;
    @Column(name = "entity_type", length = 40) private String entityType;
    @Column(name = "entity_id") private Long entityId;
    @Column(name = "old_value", columnDefinition = "TEXT") private String oldValue;
    @Column(name = "new_value", columnDefinition = "TEXT") private String newValue;
    @Column(name = "ip_address", length = 64) private String ipAddress;
    @Column(name = "created_at", updatable = false) private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() { createdAt = LocalDateTime.now(); }
}
