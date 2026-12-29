package com.scims.repository;

import com.scims.entity.EscalationEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface EscalationEventRepository extends JpaRepository<EscalationEvent, Long> {
    List<EscalationEvent> findByComplaintIdOrderByCreatedAtAsc(Long complaintId);
    Page<EscalationEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
