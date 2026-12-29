package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "survey_answers")
@Getter @Setter @NoArgsConstructor
public class SurveyAnswer {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "response_id", nullable = false) private Long responseId;
    @Column(name = "question_id", nullable = false) private Long questionId;
    @Column(name = "rating_value") private Integer ratingValue;
    @Column(name = "choice_value", length = 200) private String choiceValue;
    @Column(name = "text_value", length = 1000) private String textValue;
}
