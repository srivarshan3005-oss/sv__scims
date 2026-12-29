package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "survey_questions")
@Getter @Setter @NoArgsConstructor
public class SurveyQuestion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "survey_id", nullable = false) private Long surveyId;
    @Column(name = "sort_order", nullable = false) private int sortOrder;
    @Column(name = "question_text", nullable = false, length = 300) private String questionText;
    @Column(name = "question_type", nullable = false, length = 10) private String questionType;   // RATING | CHOICE | TEXT
    @Column(name = "choices", columnDefinition = "TEXT") private String choices;                  // newline-separated, CHOICE only
    @Column(name = "is_required", nullable = false) private boolean required = true;
}
