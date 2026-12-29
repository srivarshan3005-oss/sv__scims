package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "user_preferences")
@Getter @Setter @NoArgsConstructor
public class UserPreference {
    @Id @Column(name = "user_id") private Long userId;
    @Column(name = "dashboard_layout", length = 2000) private String dashboardLayout;
    @Column(name = "updated_at") private LocalDateTime updatedAt;
    @Column(name = "notify_in_app", nullable = false) private boolean notifyInApp = true;
    @Column(name = "notify_email", nullable = false) private boolean notifyEmail = false;
    @Column(name = "notify_status", nullable = false) private boolean notifyStatus = true;
    @Column(name = "notify_assign", nullable = false) private boolean notifyAssign = true;
    @Column(name = "notify_escalate", nullable = false) private boolean notifyEscalate = true;

    @PrePersist @PreUpdate protected void touch() { updatedAt = LocalDateTime.now(); }
}
