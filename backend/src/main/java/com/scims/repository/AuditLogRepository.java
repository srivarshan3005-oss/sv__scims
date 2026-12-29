package com.scims.repository;

import com.scims.entity.AuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;

/** Deliberately NOT a JpaRepository: only save and read are exposed, so audit rows cannot be deleted through the app. */
@org.springframework.stereotype.Repository
public interface AuditLogRepository extends Repository<AuditLog, Long> {
    AuditLog save(AuditLog log);

    @Query("SELECT a FROM AuditLog a WHERE a.createdAt >= :from AND a.createdAt < :to " +
           "AND (CAST(:action AS string) IS NULL OR a.action = :action) AND (CAST(:entityType AS string) IS NULL OR a.entityType = :entityType) " +
           "ORDER BY a.createdAt DESC")
    Page<AuditLog> search(@Param("from") java.time.LocalDateTime from, @Param("to") java.time.LocalDateTime to,
                          @Param("action") String action, @Param("entityType") String entityType, Pageable pageable);

    @Query("SELECT a FROM AuditLog a WHERE a.actorId = :actorId ORDER BY a.createdAt DESC")
    Page<AuditLog> byActor(@Param("actorId") Long actorId, Pageable pageable);

    /** Rows of {actorEmail, action, count} since a moment, for the security alert check. */
    @Query("SELECT a.actorEmail, a.action, COUNT(a) FROM AuditLog a WHERE a.createdAt >= :since AND a.action IN :actions GROUP BY a.actorEmail, a.action")
    java.util.List<Object[]> countByActorAndActionSince(@Param("since") java.time.LocalDateTime since, @Param("actions") java.util.Collection<String> actions);
}
