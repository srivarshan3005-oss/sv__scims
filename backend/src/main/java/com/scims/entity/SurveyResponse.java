package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** One citizen's submission. UNIQUE(survey_id, user_id) in the database enforces one response each. */
@Entity
@Table(name = "survey_responses")
@Getter @Setter @NoArgsConstructor
public class SurveyResponse {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "survey_id", nullable = false) private Long surveyId;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "created_at", updatable = false) private LocalDateTime createdAt;

    @PrePersist protected void onCreate() { createdAt = LocalDateTime.now(); }
}
