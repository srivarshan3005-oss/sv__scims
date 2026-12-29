package com.scims.repository;

import com.scims.entity.SurveyAnswer;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SurveyAnswerRepository extends JpaRepository<SurveyAnswer, Long> {
    @Query("SELECT a.ratingValue, COUNT(a) FROM SurveyAnswer a WHERE a.questionId = :q AND a.ratingValue IS NOT NULL GROUP BY a.ratingValue")
    List<Object[]> ratingCounts(@Param("q") Long questionId);

    @Query("SELECT a.choiceValue, COUNT(a) FROM SurveyAnswer a WHERE a.questionId = :q AND a.choiceValue IS NOT NULL GROUP BY a.choiceValue")
    List<Object[]> choiceCounts(@Param("q") Long questionId);

    @Query("SELECT a.textValue FROM SurveyAnswer a WHERE a.questionId = :q AND a.textValue IS NOT NULL AND a.textValue <> '' ORDER BY a.id DESC")
    List<String> recentTexts(@Param("q") Long questionId, Pageable pageable);
}
