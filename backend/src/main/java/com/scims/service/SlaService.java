package com.scims.service;

import com.scims.entity.Priority;
import com.scims.entity.SlaPolicy;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.SlaPolicyRepository;
import com.scims.util.SlaDefaults;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SlaService {
    /** Warn window used when no policy row applies (see resolve()). */
    static final int BUILT_IN_WARN_HOURS = 4;

    private final SlaPolicyRepository repository;
    private final AuditService auditService;

    /** Department policy first, then the global default, then built-in hours. */
    @Transactional(readOnly = true)
    public SlaPolicy resolve(Long departmentId, Priority priority) {
        if (departmentId != null) {
            var dept = repository.findFirstByDepartmentIdAndPriorityAndActiveTrue(departmentId, priority);
            if (dept.isPresent()) return dept.get();
        }
        return repository.findFirstByDepartmentIdIsNullAndPriorityAndActiveTrue(priority)
                .orElseGet(() -> SlaPolicy.builder().priority(priority)
                        .resolutionHours(SlaDefaults.hours(priority.name())).warnBeforeHours(BUILT_IN_WARN_HOURS)
                        .escalationEnabled(true).active(true).build());
    }

    /**
     * How far ahead the scheduler must look for complaints that may need a warning: the largest warning
     * window any active policy (or the built-in default) can apply. A fixed look-ahead would make
     * warnings fire late for policies configured with a longer window.
     */
    @Transactional(readOnly = true)
    public int warningLookaheadHours() {
        return Math.max(repository.maxActiveWarnBeforeHours(), BUILT_IN_WARN_HOURS);
    }

    public LocalDateTime computeDueDate(Long departmentId, Priority priority, LocalDateTime from) {
        return from.plusHours(resolve(departmentId, priority).getResolutionHours());
    }

    @Transactional(readOnly = true)
    public List<SlaPolicy> list() { return repository.findAllByOrderByDepartmentIdAscPriorityAsc(); }

    @Transactional
    public SlaPolicy upsert(Long departmentId, Priority priority, int resolutionHours, int warnBeforeHours,
                            boolean escalationEnabled, boolean active) {
        if (resolutionHours < 1 || resolutionHours > 24 * 365) throw new BadRequestException("Resolution hours must be between 1 and 8760");
        if (warnBeforeHours < 0 || warnBeforeHours >= resolutionHours) throw new BadRequestException("Warning hours must be less than resolution hours");
        SlaPolicy p = (departmentId == null
                ? repository.findFirstByDepartmentIdIsNullAndPriority(priority)
                : repository.findFirstByDepartmentIdAndPriority(departmentId, priority))
                .orElseGet(() -> SlaPolicy.builder().departmentId(departmentId).priority(priority).build());
        String old = p.getId() == null ? null : describe(p);
        p.setResolutionHours(resolutionHours); p.setWarnBeforeHours(warnBeforeHours);
        p.setEscalationEnabled(escalationEnabled); p.setActive(active);
        SlaPolicy saved = repository.save(p);
        auditService.record("SLA_POLICY_SAVED", "SLA_POLICY", saved.getId(), old, describe(saved));
        return saved;
    }

    @Transactional
    public void delete(Long id) {
        SlaPolicy p = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("SLA policy", id));
        if (p.getDepartmentId() == null) throw new BadRequestException("Global default policies cannot be deleted; deactivate or edit them");
        repository.delete(p);
        auditService.record("SLA_POLICY_DELETED", "SLA_POLICY", id, describe(p), null);
    }

    private static String describe(SlaPolicy p) {
        return "dept=" + p.getDepartmentId() + " priority=" + p.getPriority() + " hours=" + p.getResolutionHours()
                + " warn=" + p.getWarnBeforeHours() + " escalate=" + p.isEscalationEnabled() + " active=" + p.isActive();
    }
}
