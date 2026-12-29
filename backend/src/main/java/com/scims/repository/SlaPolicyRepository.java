package com.scims.repository;

import com.scims.entity.Priority;
import com.scims.entity.SlaPolicy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface SlaPolicyRepository extends JpaRepository<SlaPolicy, Long> {
    Optional<SlaPolicy> findFirstByDepartmentIdAndPriorityAndActiveTrue(Long departmentId, Priority priority);
    Optional<SlaPolicy> findFirstByDepartmentIdIsNullAndPriorityAndActiveTrue(Priority priority);
    Optional<SlaPolicy> findFirstByDepartmentIdAndPriority(Long departmentId, Priority priority);
    Optional<SlaPolicy> findFirstByDepartmentIdIsNullAndPriority(Priority priority);
    List<SlaPolicy> findAllByOrderByDepartmentIdAscPriorityAsc();

    /** Largest warn-before window among active policies (0 when there are none). */
    @Query("SELECT COALESCE(MAX(p.warnBeforeHours), 0) FROM SlaPolicy p WHERE p.active = true")
    int maxActiveWarnBeforeHours();
}
