package com.scims.repository;

import com.scims.entity.Survey;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SurveyRepository extends JpaRepository<Survey, Long> {
    List<Survey> findAllByOrderByCreatedAtDesc(Pageable pageable);
    List<Survey> findByStatusOrderByCreatedAtDesc(String status);
}
