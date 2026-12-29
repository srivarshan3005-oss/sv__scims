package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** A Super Admin's invitation to become an Admin or a department Sub Admin. Role and department are fixed here. */
@Entity
@Table(name = "enrollment_invitations")
@Getter @Setter @NoArgsConstructor
public class EnrollmentInvitation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "token_hash", nullable = false, unique = true, length = 64) private String tokenHash;
    @Column(name = "role_name", nullable = false, length = 50) private String roleName;
    @Column(name = "department_id") private Long departmentId;
    @Column(name = "invited_email", length = 150) private String invitedEmail;
    @Column(name = "created_by") private Long createdBy;
    @Column(name = "created_at", nullable = false, updatable = false) private LocalDateTime createdAt;
    @Column(name = "expires_at", nullable = false) private LocalDateTime expiresAt;
    @Column(name = "used_at") private LocalDateTime usedAt;
    @Column(name = "used_by") private Long usedBy;
    @Column(name = "revoked_at") private LocalDateTime revokedAt;

    public boolean isUsable(LocalDateTime now) { return usedAt == null && revokedAt == null && expiresAt.isAfter(now); }
}
