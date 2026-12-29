package com.scims.service;

import com.scims.entity.Survey;
import com.scims.entity.SurveyAnswer;
import com.scims.entity.SurveyQuestion;
import com.scims.entity.SurveyResponse;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.*;
import com.scims.util.SurveyValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SurveyService {
    private static final int MAX_QUESTIONS = 10;

    public record QuestionDef(String text, String type, List<String> choices, Boolean required) {}
    public record CreateRequest(String title, String description, LocalDateTime closesAt, List<QuestionDef> questions) {}
    public record AnswerIn(Long questionId, Integer rating, String choice, String text) {}
    public record SubmitRequest(List<AnswerIn> answers) {}

    public record QuestionView(Long id, int order, String text, String type, List<String> choices, boolean required) {}
    public record SurveyView(Long id, String title, String description, String status, LocalDateTime closesAt,
                             LocalDateTime createdAt, long responseCount, boolean answered, List<QuestionView> questions) {}
    public record QuestionResult(Long id, String text, String type, long answers, Double average,
                                 Map<String, Long> distribution, List<String> texts) {}
    public record Results(Long id, String title, String status, long responses, List<QuestionResult> questions) {}

    private final SurveyRepository surveys;
    private final SurveyQuestionRepository questions;
    private final SurveyResponseRepository responses;
    private final SurveyAnswerRepository answers;
    private final AuditService audit;

    private static List<String> splitChoices(String s) {
        return s == null || s.isBlank() ? List.of() : Arrays.asList(s.split("\\n"));
    }

    private QuestionView qv(SurveyQuestion q) {
        return new QuestionView(q.getId(), q.getSortOrder(), q.getQuestionText(), q.getQuestionType(), splitChoices(q.getChoices()), q.isRequired());
    }

    private boolean isOpen(Survey s, LocalDateTime now) {
        return "OPEN".equals(s.getStatus()) && (s.getClosesAt() == null || s.getClosesAt().isAfter(now));
    }

    private SurveyView view(Survey s, boolean withQuestions, boolean answered) {
        List<QuestionView> qs = withQuestions
                ? questions.findBySurveyIdOrderBySortOrderAsc(s.getId()).stream().map(this::qv).collect(Collectors.toList()) : List.of();
        return new SurveyView(s.getId(), s.getTitle(), s.getDescription(), s.getStatus(), s.getClosesAt(), s.getCreatedAt(),
                responses.countBySurveyId(s.getId()), answered, qs);
    }

    // ---- Super Admin ----
    @Transactional
    public SurveyView create(CreateRequest r, Long adminId) {
        String title = r.title() == null ? "" : r.title().trim();
        if (title.length() < 3 || title.length() > 150) throw new BadRequestException("Title must be 3 to 150 characters");
        if (r.description() != null && r.description().length() > 2000) throw new BadRequestException("Description is too long");
        if (r.questions() == null || r.questions().isEmpty() || r.questions().size() > MAX_QUESTIONS) {
            throw new BadRequestException("A survey needs 1 to " + MAX_QUESTIONS + " questions");
        }
        if (r.closesAt() != null && !r.closesAt().isAfter(LocalDateTime.now())) throw new BadRequestException("The closing time must be in the future");
        Survey s = new Survey();
        s.setTitle(title); s.setDescription(r.description() == null || r.description().isBlank() ? null : r.description().trim());
        s.setClosesAt(r.closesAt()); s.setCreatedBy(adminId);
        Survey saved = surveys.save(s);
        int order = 1;
        for (QuestionDef d : r.questions()) {
            String text = d.text() == null ? "" : d.text().trim();
            if (text.length() < 3 || text.length() > 300) throw new BadRequestException("Question " + order + ": text must be 3 to 300 characters");
            String type = d.type() == null ? "" : d.type().trim().toUpperCase();
            SurveyQuestion q = new SurveyQuestion();
            q.setSurveyId(saved.getId()); q.setSortOrder(order++); q.setQuestionText(text);
            q.setRequired(d.required() == null || d.required());
            switch (type) {
                case SurveyValidator.RATING, SurveyValidator.TEXT -> q.setQuestionType(type);
                case SurveyValidator.CHOICE -> {
                    List<String> cs = d.choices() == null ? List.of() : d.choices().stream()
                            .filter(Objects::nonNull).map(c -> c.replace("\n", " ").trim()).filter(c -> !c.isEmpty()).distinct().collect(Collectors.toList());
                    if (cs.size() < 2 || cs.size() > 8 || cs.stream().anyMatch(c -> c.length() > 100)) {
                        throw new BadRequestException("Question " + (order - 1) + ": give 2 to 8 distinct choices of at most 100 characters");
                    }
                    q.setQuestionType(type); q.setChoices(String.join("\n", cs));
                }
                default -> throw new BadRequestException("Question " + (order - 1) + ": type must be RATING, CHOICE or TEXT");
            }
            questions.save(q);
        }
        audit.record("SURVEY_CREATED", "SURVEY", saved.getId(), null, "title=" + title);
        return view(saved, true, false);
    }

    @Transactional(readOnly = true)
    public List<SurveyView> listAdmin() {
        return surveys.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 100)).stream().map(s -> view(s, false, false)).collect(Collectors.toList());
    }

    @Transactional
    public SurveyView setStatus(Long id, String status) {
        Survey s = surveys.findById(id).orElseThrow(() -> new ResourceNotFoundException("Survey", id));
        String next = status == null ? "" : status.trim().toUpperCase();
        boolean ok = ("DRAFT".equals(s.getStatus()) && "OPEN".equals(next)) || ("OPEN".equals(s.getStatus()) && "CLOSED".equals(next));
        if (!ok) throw new BadRequestException("A survey can only go DRAFT to OPEN, or OPEN to CLOSED");
        String old = s.getStatus();
        s.setStatus(next);
        audit.record("SURVEY_STATUS_CHANGED", "SURVEY", id, old, next);
        return view(surveys.save(s), true, false);
    }

    @Transactional
    public void delete(Long id) {
        Survey s = surveys.findById(id).orElseThrow(() -> new ResourceNotFoundException("Survey", id));
        if (!"DRAFT".equals(s.getStatus())) throw new BadRequestException("Only draft surveys can be deleted; close an open survey instead so its responses are kept");
        surveys.delete(s);
        audit.record("SURVEY_DELETED", "SURVEY", id, s.getTitle(), null);
    }

    /** Aggregated, anonymous results: no user ids, free-text answers listed without any attribution. */
    @Transactional(readOnly = true)
    public Results results(Long id) {
        Survey s = surveys.findById(id).orElseThrow(() -> new ResourceNotFoundException("Survey", id));
        List<QuestionResult> out = new ArrayList<>();
        for (SurveyQuestion q : questions.findBySurveyIdOrderBySortOrderAsc(id)) {
            Map<String, Long> dist = new LinkedHashMap<>();
            Double avg = null; long n = 0; List<String> texts = List.of();
            switch (q.getQuestionType()) {
                case SurveyValidator.RATING -> {
                    for (int i = 1; i <= 5; i++) dist.put(String.valueOf(i), 0L);
                    double sum = 0;
                    for (Object[] row : answers.ratingCounts(q.getId())) {
                        long c = ((Number) row[1]).longValue(); int v = ((Number) row[0]).intValue();
                        dist.put(String.valueOf(v), c); n += c; sum += (double) v * c;
                    }
                    avg = n == 0 ? null : Math.round(sum / n * 100.0) / 100.0;
                }
                case SurveyValidator.CHOICE -> {
                    for (String c : splitChoices(q.getChoices())) dist.put(c, 0L);
                    for (Object[] row : answers.choiceCounts(q.getId())) { long c = ((Number) row[1]).longValue(); dist.put((String) row[0], c); n += c; }
                }
                default -> { texts = answers.recentTexts(q.getId(), PageRequest.of(0, 50)); n = texts.size(); }
            }
            out.add(new QuestionResult(q.getId(), q.getQuestionText(), q.getQuestionType(), n, avg, dist, texts));
        }
        return new Results(s.getId(), s.getTitle(), s.getStatus(), responses.countBySurveyId(id), out);
    }

    // ---- Citizen ----
    @Transactional(readOnly = true)
    public List<SurveyView> openFor(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        List<Survey> open = surveys.findByStatusOrderByCreatedAtDesc("OPEN").stream().filter(s -> isOpen(s, now)).collect(Collectors.toList());
        Set<Long> done = open.isEmpty() ? Set.of() : responses.findByUserIdAndSurveyIdIn(userId, open.stream().map(Survey::getId).collect(Collectors.toList()))
                .stream().map(SurveyResponse::getSurveyId).collect(Collectors.toSet());
        return open.stream().map(s -> view(s, false, done.contains(s.getId()))).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public SurveyView getOpen(Long id, Long userId) {
        Survey s = surveys.findById(id).orElseThrow(() -> new ResourceNotFoundException("Survey", id));
        if (!isOpen(s, LocalDateTime.now())) throw new ResourceNotFoundException("Survey", id);   // drafts and closed surveys are invisible
        return view(s, true, responses.existsBySurveyIdAndUserId(id, userId));
    }

    @Transactional
    public void submit(Long id, Long userId, SubmitRequest req) {
        Survey s = surveys.findById(id).orElseThrow(() -> new ResourceNotFoundException("Survey", id));
        if (!isOpen(s, LocalDateTime.now())) throw new BadRequestException("This survey is not open");
        if (responses.existsBySurveyIdAndUserId(id, userId)) throw new BadRequestException("You have already answered this survey");
        List<SurveyQuestion> qs = questions.findBySurveyIdOrderBySortOrderAsc(id);
        List<SurveyValidator.Question> defs = qs.stream().map(q -> new SurveyValidator.Question(q.getId(), q.getQuestionType(), q.isRequired(), splitChoices(q.getChoices()))).collect(Collectors.toList());
        List<SurveyValidator.Answer> given = req == null || req.answers() == null ? List.of()
                : req.answers().stream().filter(Objects::nonNull).map(a -> new SurveyValidator.Answer(a.questionId(), a.rating(), a.choice(), a.text())).collect(Collectors.toList());
        List<String> problems = SurveyValidator.validate(defs, given);
        if (!problems.isEmpty()) throw new BadRequestException(problems.get(0));
        SurveyResponse r = new SurveyResponse();
        r.setSurveyId(id); r.setUserId(userId);
        SurveyResponse saved = responses.save(r);                 // UNIQUE(survey_id,user_id) backstops a double-click race (-> 409)
        for (SurveyValidator.Answer a : given) {
            SurveyAnswer row = new SurveyAnswer();
            row.setResponseId(saved.getId()); row.setQuestionId(a.questionId());
            row.setRatingValue(a.rating()); row.setChoiceValue(a.choice());
            String t = a.text() == null ? null : a.text().trim();
            row.setTextValue(t == null || t.isEmpty() ? null : t);
            answers.save(row);
        }
    }
}
