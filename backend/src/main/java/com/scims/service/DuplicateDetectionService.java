package com.scims.service;

import com.scims.entity.Complaint;
import com.scims.repository.ComplaintRepository;
import com.scims.util.ReferenceNumbers;
import com.scims.util.TextSimilarity;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/** Rule-based, explainable matching. Never blocks a submission; it only flags and suggests. */
@Service
@RequiredArgsConstructor
public class DuplicateDetectionService {
    public static final double SUGGEST_THRESHOLD = 0.5;
    public static final double FLAG_THRESHOLD = 0.75;
    private static final int WINDOW_DAYS = 30;

    private final ComplaintRepository complaintRepository;

    /** Privacy-safe view for citizens: no title, no reporter, no free text. */
    public record Match(Long id, String referenceNumber, String categoryName, String status,
                        LocalDateTime createdAt, double score, String title) {}

    @Transactional(readOnly = true)
    public List<Match> findSimilar(Long categoryId, String title, String location, Double lat, Double lon,
                                   Long excludeComplaintId, boolean includeDetails, double minScore) {
        LocalDateTime since = LocalDateTime.now().minusDays(WINDOW_DAYS);
        return complaintRepository.findRecentByCategory(categoryId, since).stream()
                .filter(c -> excludeComplaintId == null || !c.getId().equals(excludeComplaintId))
                .map(c -> toMatch(c, TextSimilarity.score(title, location, lat, lon, c.getTitle(), c.getLocation(), c.getLatitude(), c.getLongitude()), includeDetails))
                .filter(m -> m.score() >= minScore)
                .sorted(Comparator.comparingDouble(Match::score).reversed())
                .limit(5).collect(Collectors.toList());
    }

    /** Id of the best match at or above the flag threshold, else null. */
    @Transactional(readOnly = true)
    public Long likelyDuplicateOf(Long categoryId, String title, String location, Double lat, Double lon) {
        List<Match> m = findSimilar(categoryId, title, location, lat, lon, null, false, FLAG_THRESHOLD);
        return m.isEmpty() ? null : m.get(0).id();
    }

    private static Match toMatch(Complaint c, double score, boolean details) {
        return new Match(details ? c.getId() : null, ReferenceNumbers.of(c.getId(), c.getCreatedAt()),
                c.getCategory().getName(), c.getStatus().name(), c.getCreatedAt(),
                Math.round(score * 100.0) / 100.0, details ? c.getTitle() : null);
    }
}
