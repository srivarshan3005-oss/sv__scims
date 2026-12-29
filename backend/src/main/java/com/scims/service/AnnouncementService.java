package com.scims.service;

import com.scims.entity.Announcement;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.AnnouncementRepository;
import com.scims.util.Paging;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AnnouncementService {
    public static final Set<String> SEVERITIES = Set.of("INFO", "WARNING", "URGENT");
    public static final Set<String> AUDIENCES = Set.of("ALL", "CITIZENS", "STAFF");

    public record Request(String title, String body, String severity, String audience,
                          LocalDateTime publishAt, LocalDateTime expiresAt) {}

    public record View(Long id, String title, String body, String severity, String audience, boolean published,
                       LocalDateTime publishAt, LocalDateTime expiresAt, LocalDateTime createdAt, LocalDateTime updatedAt) {}

    private final AnnouncementRepository repository;
    private final AuditService auditService;

    private static View view(Announcement a) {
        return new View(a.getId(), a.getTitle(), a.getBody(), a.getSeverity(), a.getAudience(), a.isPublished(),
                a.getPublishAt(), a.getExpiresAt(), a.getCreatedAt(), a.getUpdatedAt());
    }

    private static void apply(Announcement a, Request r) {
        String title = r.title() == null ? "" : r.title().trim();
        String body = r.body() == null ? "" : r.body().trim();
        if (title.length() < 3 || title.length() > 150) throw new BadRequestException("Title must be 3 to 150 characters");
        if (body.length() < 3 || body.length() > 4000) throw new BadRequestException("Message must be 3 to 4000 characters");
        String severity = r.severity() == null ? "INFO" : r.severity().trim().toUpperCase();
        String audience = r.audience() == null ? "ALL" : r.audience().trim().toUpperCase();
        if (!SEVERITIES.contains(severity)) throw new BadRequestException("Severity must be INFO, WARNING or URGENT");
        if (!AUDIENCES.contains(audience)) throw new BadRequestException("Audience must be ALL, CITIZENS or STAFF");
        if (r.publishAt() != null && r.expiresAt() != null && !r.expiresAt().isAfter(r.publishAt())) {
            throw new BadRequestException("The expiry must be after the publish time");
        }
        a.setTitle(title); a.setBody(body); a.setSeverity(severity); a.setAudience(audience);
        a.setPublishAt(r.publishAt()); a.setExpiresAt(r.expiresAt());
    }

    @Transactional
    public View create(Request r, Long adminId) {
        Announcement a = new Announcement();
        apply(a, r);
        a.setCreatedBy(adminId);
        Announcement saved = repository.save(a);
        auditService.record("ANNOUNCEMENT_CREATED", "ANNOUNCEMENT", saved.getId(), null, "title=" + saved.getTitle());
        return view(saved);
    }

    @Transactional
    public View update(Long id, Request r) {
        Announcement a = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Announcement", id));
        apply(a, r);
        auditService.record("ANNOUNCEMENT_UPDATED", "ANNOUNCEMENT", id, null, null);
        return view(repository.save(a));
    }

    @Transactional
    public View setPublished(Long id, boolean published) {
        Announcement a = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Announcement", id));
        boolean old = a.isPublished();
        a.setPublished(published);
        auditService.record(published ? "ANNOUNCEMENT_PUBLISHED" : "ANNOUNCEMENT_UNPUBLISHED", "ANNOUNCEMENT", id, String.valueOf(old), String.valueOf(published));
        return view(repository.save(a));
    }

    @Transactional
    public void delete(Long id) {
        Announcement a = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Announcement", id));
        repository.delete(a);
        auditService.record("ANNOUNCEMENT_DELETED", "ANNOUNCEMENT", id, a.getTitle(), null);
    }

    @Transactional(readOnly = true)
    public List<View> listAll(int page, int size) {
        return repository.findAllByOrderByCreatedAtDesc(Paging.of(page, size)).getContent().stream().map(AnnouncementService::view).collect(Collectors.toList());
    }

    /** Published, in-window announcements for the given audiences (newest first, at most 20). */
    @Transactional(readOnly = true)
    public List<View> active(Set<String> audiences) {
        return repository.findActive(LocalDateTime.now(), audiences, PageRequest.of(0, 20)).stream().map(AnnouncementService::view).collect(Collectors.toList());
    }
}
