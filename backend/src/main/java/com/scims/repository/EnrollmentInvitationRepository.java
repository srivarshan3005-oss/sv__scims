package com.scims.repository;

import com.scims.entity.EnrollmentInvitation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface EnrollmentInvitationRepository extends JpaRepository<EnrollmentInvitation, Long> {
    Optional<EnrollmentInvitation> findByTokenHash(String tokenHash);

    List<EnrollmentInvitation> findTop100ByOrderByCreatedAtDesc();

    /** Atomic single use. */
    @Modifying
    @Query("UPDATE EnrollmentInvitation i SET i.usedAt = :now, i.usedBy = :userId WHERE i.id = :id AND i.usedAt IS NULL AND i.revokedAt IS NULL AND i.expiresAt > :now")
    int consume(@Param("id") Long id, @Param("userId") Long userId, @Param("now") LocalDateTime now);
}
