package com.scims.util;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class SurveyValidatorTest {
    private static final List<SurveyValidator.Question> QS = List.of(
            new SurveyValidator.Question(1L, "RATING", true, List.of()),
            new SurveyValidator.Question(2L, "CHOICE", true, List.of("Yes", "No")),
            new SurveyValidator.Question(3L, "TEXT", false, List.of()));

    @Test void validSubmissionPasses() {
        assertTrue(SurveyValidator.validate(QS, List.of(new SurveyValidator.Answer(1L, 5, null, null), new SurveyValidator.Answer(2L, null, "Yes", null))).isEmpty());
    }
    @Test void requiredQuestionsMustBeAnswered() {
        assertEquals(2, SurveyValidator.validate(QS, List.of()).size());
    }
    @Test void badRatingChoiceUnknownAndDuplicateAreRejected() {
        assertFalse(SurveyValidator.validate(QS, List.of(new SurveyValidator.Answer(1L, 6, null, null), new SurveyValidator.Answer(2L, null, "Yes", null))).isEmpty());
        assertFalse(SurveyValidator.validate(QS, List.of(new SurveyValidator.Answer(1L, 3, null, null), new SurveyValidator.Answer(2L, null, "Maybe", null))).isEmpty());
        assertFalse(SurveyValidator.validate(QS, List.of(new SurveyValidator.Answer(9L, 3, null, null))).isEmpty());
        assertFalse(SurveyValidator.validate(QS, List.of(new SurveyValidator.Answer(1L, 3, null, null), new SurveyValidator.Answer(1L, 4, null, null), new SurveyValidator.Answer(2L, null, "No", null))).isEmpty());
    }
    @Test void textLengthIsLimited() {
        List<SurveyValidator.Answer> a = List.of(new SurveyValidator.Answer(1L, 3, null, null), new SurveyValidator.Answer(2L, null, "No", null),
                new SurveyValidator.Answer(3L, null, null, "x".repeat(1001)));
        assertFalse(SurveyValidator.validate(QS, a).isEmpty());
    }
}
