package com.scims.repository;

import com.scims.entity.SurveyResponse;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface SurveyResponseRepository extends JpaRepository<SurveyResponse, Long> {
    boolean existsBySurveyIdAndUserId(Long surveyId, Long userId);
    long countBySurveyId(Long surveyId);
    List<SurveyResponse> findByUserIdAndSurveyIdIn(Long userId, Collection<Long> surveyIds);
}
