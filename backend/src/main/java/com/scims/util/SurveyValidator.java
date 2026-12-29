package com.scims.util;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Validates a citizen's survey submission against the survey's question definitions. */
public final class SurveyValidator {
    private SurveyValidator() {}
    public static final String RATING = "RATING", CHOICE = "CHOICE", TEXT = "TEXT";
    public static final int MAX_TEXT = 1000;

    public record Question(Long id, String type, boolean required, List<String> choices) {}
    public record Answer(Long questionId, Integer rating, String choice, String text) {}

    /** @return list of problems; empty means valid. Messages are safe to show to the user. */
    public static List<String> validate(List<Question> questions, List<Answer> answers) {
        List<String> problems = new ArrayList<>();
        Map<Long, Question> byId = new HashMap<>();
        for (Question q : questions) byId.put(q.id(), q);
        Set<Long> seen = new HashSet<>();
        if (answers == null) answers = List.of();
        for (Answer a : answers) {
            Question q = byId.get(a.questionId());
            if (q == null) { problems.add("Unknown question " + a.questionId()); continue; }
            if (!seen.add(q.id())) { problems.add("Duplicate answer for question " + q.id()); continue; }
            switch (q.type()) {
                case RATING -> { if (a.rating() == null || a.rating() < 1 || a.rating() > 5) problems.add("Question " + q.id() + ": rating must be 1 to 5"); }
                case CHOICE -> { if (a.choice() == null || !q.choices().contains(a.choice())) problems.add("Question " + q.id() + ": choose one of the listed options"); }
                case TEXT -> {
                    String t = a.text() == null ? "" : a.text().trim();
                    if (t.isEmpty() && q.required()) problems.add("Question " + q.id() + ": an answer is required");
                    if (t.length() > MAX_TEXT) problems.add("Question " + q.id() + ": answer is too long");
                }
                default -> problems.add("Question " + q.id() + " has an unsupported type");
            }
        }
        for (Question q : questions) {
            if (q.required() && !seen.contains(q.id())) problems.add("Question " + q.id() + " is required");
        }
        return problems;
    }
}
