package com.scims.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/** departmentId == null means the global default for that priority. */
@Entity
@Table(name = "sla_policies")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class SlaPolicy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "department_id") private Long departmentId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10) private Priority priority;
    @Column(name = "resolution_hours", nullable = false) private int resolutionHours;
    @Column(name = "warn_before_hours", nullable = false) private int warnBeforeHours;
    @Column(name = "escalation_enabled", nullable = false) private boolean escalationEnabled;
    @Column(nullable = false) private boolean active;
    @Column(name = "updated_at") private LocalDateTime updatedAt;

    @PrePersist @PreUpdate
    protected void touch() { updatedAt = LocalDateTime.now(); }
}
