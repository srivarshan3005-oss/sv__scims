package com.scims.service;

import com.scims.entity.ComplaintStatus;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.ComplaintRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.Set;

/**
 * Archival, not deletion. Closed and rejected complaints older than the cut-off are flagged archived so they leave
 * the day-to-day lists and maps; the rows, evidence and history stay in the database and can be restored.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RetentionService {
    static final Set<ComplaintStatus> ARCHIVABLE = EnumSet.of(ComplaintStatus.CLOSED, ComplaintStatus.REJECTED);

    public record Preview(int olderThanDays, long eligible) {}

    private final ComplaintRepository repository;
    private final AuditService auditService;

    @Value("${app.retention.min-days:90}") private int minDays;
    @Value("${app.retention.auto-archive-days:0}") private int autoDays;

    private int checkDays(int days) {
        if (days < minDays) throw new BadRequestException("Complaints can only be archived after at least " + minDays + " days");
        if (days > 3650) throw new BadRequestException("Choose a period of at most 3650 days");
        return days;
    }

    @Transactional(readOnly = true)
    public Preview preview(int olderThanDays) {
        int d = checkDays(olderThanDays);
        return new Preview(d, repository.countArchivable(ARCHIVABLE, LocalDateTime.now().minusDays(d)));
    }

    @Transactional
    public int archive(int olderThanDays) {
        int d = checkDays(olderThanDays);
        int n = repository.archiveOlderThan(ARCHIVABLE, LocalDateTime.now().minusDays(d), LocalDateTime.now());
        auditService.record("COMPLAINTS_ARCHIVED", "COMPLAINT", null, null, "olderThanDays=" + d + " count=" + n);
        return n;
    }

    @Transactional
    public void restore(Long id) {
        if (repository.restore(id) == 0) throw new ResourceNotFoundException("Archived complaint", id);
        auditService.record("COMPLAINT_RESTORED", "COMPLAINT", id, "archived", null);
    }

    /** Daily at 02:30 server time, only when RETENTION_AUTO_ARCHIVE_DAYS is set to a positive value. */
    @Scheduled(cron = "0 30 2 * * *")
    public void scheduled() {
        if (autoDays <= 0) return;
        try { log.info("Auto-archive moved {} complaints", archive(autoDays)); }
        catch (RuntimeException e) { log.warn("Auto-archive skipped: {}", e.getMessage()); }
    }
}
