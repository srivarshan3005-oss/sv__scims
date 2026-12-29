package com.scims.service;

import com.scims.entity.Complaint;
import com.scims.repository.ComplaintRepository;
import com.scims.util.CsvUtil;
import com.scims.util.ReferenceNumbers;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ReportService {
    private static final int MAX_DAYS = 366;
    private final ComplaintRepository complaintRepository;
    private final AuditService auditService;

    private LocalDateTime[] range(LocalDate from, LocalDate to) {
        LocalDate t = to != null ? to : LocalDate.now();
        LocalDate f = from != null ? from : t.minusDays(30);
        if (f.isAfter(t)) throw new com.scims.exception.BadRequestException("'from' must not be after 'to'");
        if (f.plusDays(MAX_DAYS).isBefore(t)) throw new com.scims.exception.BadRequestException("Date range may not exceed " + MAX_DAYS + " days");
        return new LocalDateTime[]{f.atStartOfDay(), t.plusDays(1).atStartOfDay()};
    }

    @Transactional(readOnly = true)
    public ReportCalculator.Summary summary(LocalDate from, LocalDate to, Long departmentId) {
        LocalDateTime[] r = range(from, to);
        return ReportCalculator.compute(complaintRepository.findForReport(r[0], r[1], departmentId), LocalDateTime.now());
    }

    @Transactional(readOnly = true)
    public ReportExtras.Extras extras(LocalDate from, LocalDate to, Long departmentId) {
        LocalDateTime[] r = range(from, to);
        return ReportExtras.compute(complaintRepository.findForReport(r[0], r[1], departmentId), LocalDateTime.now());
    }

    @Transactional(readOnly = true)
    public String csv(LocalDate from, LocalDate to, Long departmentId) {
        LocalDateTime[] r = range(from, to);
        List<Complaint> list = complaintRepository.findForReport(r[0], r[1], departmentId);
        StringBuilder sb = new StringBuilder(CsvUtil.row("Reference", "Title", "Category", "Department", "Status", "Priority",
                "Created", "SLA due", "Resolved", "Escalation level"));
        for (Complaint c : list) {
            sb.append(CsvUtil.row(ReferenceNumbers.of(c.getId(), c.getCreatedAt()), c.getTitle(), c.getCategory().getName(),
                    c.getDepartment() != null ? c.getDepartment().getName() : "", c.getStatus(), c.getPriority(),
                    c.getCreatedAt(), c.getSlaDueAt(), c.getResolvedAt(), c.getEscalationLevel()));
        }
        auditService.record("REPORT_EXPORTED", "REPORT", null, null, "rows=" + list.size() + " dept=" + departmentId);
        return sb.toString();
    }
}
