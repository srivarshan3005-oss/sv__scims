package com.scims.repository;

import com.scims.entity.Complaint;
import com.scims.entity.ComplaintStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ComplaintRepository extends JpaRepository<Complaint, Long>,
        org.springframework.data.jpa.repository.JpaSpecificationExecutor<Complaint> {

    Page<Complaint> findByUserId(Long userId, Pageable pageable);

    List<Complaint> findByUserId(Long userId);

    /**
     * Wrapped the OR search clause in parentheses so AND/OR precedence
     * works correctly. Without parens, (CAST(:search AS string) IS NULL OR ...) was evaluated
     * as: (status AND categoryId AND title) OR location — wrong logic.
     */
    @Query("SELECT c FROM Complaint c WHERE " +
           "(:status IS NULL OR c.status = :status) AND " +
           "(:categoryId IS NULL OR c.category.id = :categoryId) AND " +
           "(CAST(:search AS string) IS NULL OR (LOWER(c.title) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%')) " +
           " OR LOWER(c.location) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%'))))")
    Page<Complaint> findAllWithFilters(
            @Param("status") ComplaintStatus status,
            @Param("categoryId") Long categoryId,
            @Param("search") String search,
            Pageable pageable);

    /**
     * Same filter logic as findAllWithFilters but scoped to a single
     * department — used by Sub Admins, who must never see complaints
     * outside their own department.
     */
    @Query("SELECT c FROM Complaint c WHERE " +
           "c.department.id = :departmentId AND " +
           "(:status IS NULL OR c.status = :status) AND " +
           "(:categoryId IS NULL OR c.category.id = :categoryId) AND " +
           "(CAST(:search AS string) IS NULL OR (LOWER(c.title) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%')) " +
           " OR LOWER(c.location) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%'))))")
    Page<Complaint> findAllByDepartmentWithFilters(
            @Param("departmentId") Long departmentId,
            @Param("status") ComplaintStatus status,
            @Param("categoryId") Long categoryId,
            @Param("search") String search,
            Pageable pageable);

    long countByDepartmentId(Long departmentId);

    long countByDepartmentIdAndStatus(Long departmentId, ComplaintStatus status);

    long countByStatus(ComplaintStatus status);

    long countByUserId(Long userId);

    @Query("SELECT c.status, COUNT(c) FROM Complaint c GROUP BY c.status")
    List<Object[]> countByStatusGrouped();

    @Query("SELECT COUNT(c) FROM Complaint c WHERE c.user.id = :userId AND c.status = :status")
    long countByUserIdAndStatus(@Param("userId") Long userId,
                                 @Param("status") ComplaintStatus status);

    // ---- SLA processing (conditional updates make the scheduler safe to run on several instances) ----
    @Query("SELECT c FROM Complaint c WHERE c.status IN :open AND c.slaDueAt IS NOT NULL AND c.slaDueAt < :now AND c.escalationLevel = 0")
    List<Complaint> findOverdueNotEscalated(@Param("open") java.util.Collection<ComplaintStatus> open,
                                            @Param("now") java.time.LocalDateTime now);

    @Query("SELECT c FROM Complaint c WHERE c.status IN :open AND c.slaDueAt IS NOT NULL AND c.slaDueAt < :cutoff AND c.escalationLevel = 1")
    List<Complaint> findLongOverdueLevelOne(@Param("open") java.util.Collection<ComplaintStatus> open,
                                            @Param("cutoff") java.time.LocalDateTime cutoff);

    @Query("SELECT c FROM Complaint c WHERE c.status IN :open AND c.slaDueAt IS NOT NULL AND c.slaDueAt >= :now AND c.slaDueAt < :until AND c.slaWarned = false")
    List<Complaint> findDueSoonNotWarned(@Param("open") java.util.Collection<ComplaintStatus> open,
                                         @Param("now") java.time.LocalDateTime now,
                                         @Param("until") java.time.LocalDateTime until);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @Query("UPDATE Complaint c SET c.escalationLevel = :to WHERE c.id = :id AND c.escalationLevel = :from")
    int bumpEscalation(@Param("id") Long id, @Param("from") int from, @Param("to") int to);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @Query("UPDATE Complaint c SET c.slaWarned = true WHERE c.id = :id AND c.slaWarned = false")
    int markWarned(@Param("id") Long id);

    // ---- duplicate detection + reports ----
    @Query("SELECT c FROM Complaint c WHERE c.category.id = :categoryId AND c.createdAt >= :since AND c.status <> com.scims.entity.ComplaintStatus.REJECTED")
    List<Complaint> findRecentByCategory(@Param("categoryId") Long categoryId, @Param("since") java.time.LocalDateTime since);

    @Query("SELECT c FROM Complaint c WHERE c.createdAt >= :from AND c.createdAt < :to AND (:departmentId IS NULL OR c.department.id = :departmentId) ORDER BY c.createdAt")
    List<Complaint> findForReport(@Param("from") java.time.LocalDateTime from, @Param("to") java.time.LocalDateTime to,
                                  @Param("departmentId") Long departmentId);

    // ---- area analytics (coordinates + status + category only; never text or reporter) ----
    @Query("SELECT c.latitude, c.longitude, c.status, c.category.name FROM Complaint c " +
           "WHERE c.latitude IS NOT NULL AND c.longitude IS NOT NULL AND c.archivedAt IS NULL " +
           "AND c.createdAt >= :from AND c.createdAt < :to AND (:departmentId IS NULL OR c.department.id = :departmentId) " +
           "ORDER BY c.id DESC")
    List<Object[]> findGeoForAnalytics(@Param("from") java.time.LocalDateTime from, @Param("to") java.time.LocalDateTime to,
                                       @Param("departmentId") Long departmentId, Pageable pageable);

    // ---- retention / archival ----
    @Query("SELECT COUNT(c) FROM Complaint c WHERE c.archivedAt IS NULL AND c.status IN :statuses " +
           "AND COALESCE(c.resolvedAt, c.updatedAt) < :cutoff")
    long countArchivable(@Param("statuses") java.util.Collection<ComplaintStatus> statuses,
                         @Param("cutoff") java.time.LocalDateTime cutoff);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @Query("UPDATE Complaint c SET c.archivedAt = :now WHERE c.archivedAt IS NULL AND c.status IN :statuses " +
           "AND COALESCE(c.resolvedAt, c.updatedAt) < :cutoff")
    int archiveOlderThan(@Param("statuses") java.util.Collection<ComplaintStatus> statuses,
                         @Param("cutoff") java.time.LocalDateTime cutoff, @Param("now") java.time.LocalDateTime now);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @Query("UPDATE Complaint c SET c.archivedAt = NULL WHERE c.id = :id AND c.archivedAt IS NOT NULL")
    int restore(@Param("id") Long id);

    // ---- staff workload (open = PENDING or IN_PROGRESS, not archived) ----
    @Query("SELECT c.assignedTo.id, COUNT(c) FROM Complaint c WHERE c.assignedTo IS NOT NULL AND c.archivedAt IS NULL "
         + "AND c.status IN (com.scims.entity.ComplaintStatus.PENDING, com.scims.entity.ComplaintStatus.IN_PROGRESS) GROUP BY c.assignedTo.id")
    List<Object[]> openCountByAssignee();

    @Query("SELECT c.assignedTo.id, COUNT(c) FROM Complaint c WHERE c.assignedTo IS NOT NULL AND c.archivedAt IS NULL AND c.slaDueAt < :now "
         + "AND c.status IN (com.scims.entity.ComplaintStatus.PENDING, com.scims.entity.ComplaintStatus.IN_PROGRESS) GROUP BY c.assignedTo.id")
    List<Object[]> overdueCountByAssignee(@Param("now") java.time.LocalDateTime now);

    @Query("SELECT c.assignedTo.id, COUNT(c) FROM Complaint c WHERE c.assignedTo IS NOT NULL AND c.resolvedAt >= :since "
         + "AND c.status IN (com.scims.entity.ComplaintStatus.RESOLVED, com.scims.entity.ComplaintStatus.CLOSED) GROUP BY c.assignedTo.id")
    List<Object[]> resolvedSinceByAssignee(@Param("since") java.time.LocalDateTime since);
}
