package com.scims.service;

import com.scims.dto.response.NotificationResponse;
import com.scims.dto.response.PageResponse;
import com.scims.entity.Notification;
import com.scims.entity.User;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.NotificationRepository;
import com.scims.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class NotificationService {
    public static final String SUBMITTED = "COMPLAINT_SUBMITTED", ASSIGNED = "ASSIGNED", STATUS = "STATUS_CHANGED",
            RESOLVED = "RESOLVED", REOPENED = "REOPENED", SLA_WARNING = "SLA_WARNING", ESCALATED = "ESCALATED";

    private final NotificationRepository repository;
    private final UserRepository userRepository;
    private final com.scims.repository.UserPreferenceRepository preferenceRepository;
    private final MailService mailService;

    @Transactional
    public void notifyUser(Long userId, String type, String title, String message, Long complaintId) {
        if (userId == null) return;
        com.scims.entity.UserPreference pref = preferenceRepository.findById(userId).orElse(null);
        if (pref != null && !allowed(pref, type)) return;
        if (pref != null && pref.isNotifyEmail()) {
            userRepository.findById(userId).ifPresent(u -> mailService.send(u.getEmail(), "SCIMS: " + title, message == null ? title : message));
        }
        if (pref != null && !pref.isNotifyInApp()) return;
        repository.save(Notification.builder().userId(userId).type(type).title(title)
                .message(message).complaintId(complaintId).build());
    }

    /** Category switches from the person's notification preferences. Unknown types are always delivered. */
    static boolean allowed(com.scims.entity.UserPreference p, String type) {
        if (ASSIGNED.equals(type)) return p.isNotifyAssign();
        if (ESCALATED.equals(type) || SLA_WARNING.equals(type)) return p.isNotifyEscalate();
        if (SUBMITTED.equals(type) || STATUS.equals(type) || RESOLVED.equals(type) || REOPENED.equals(type)) return p.isNotifyStatus();
        return true;
    }

    @Transactional
    public void notifyDepartment(Long departmentId, String type, String title, String message, Long complaintId) {
        if (departmentId == null) return;
        for (User u : userRepository.findActiveSubAdminsByDepartment(departmentId)) {
            notifyUser(u.getId(), type, title, message, complaintId);
        }
    }

    @Transactional
    public void notifySuperAdmins(String type, String title, String message, Long complaintId) {
        for (User u : userRepository.findActiveSuperAdmins()) notifyUser(u.getId(), type, title, message, complaintId);
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> list(Long userId, int page, int size) {
        return PageResponse.from(repository
                .findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(page, Math.min(Math.max(size, 1), 50)))
                .map(n -> new NotificationResponse(n.getId(), n.getType(), n.getTitle(), n.getMessage(),
                        n.getComplaintId(), n.isSeen(), n.getCreatedAt())));
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) { return repository.countByUserIdAndSeenFalse(userId); }

    /** Only the owner can mark a notification read; other users' ids behave as "not found". */
    @Transactional
    public void markRead(Long id, Long userId) {
        Notification n = repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification", id));
        n.setSeen(true);
        repository.save(n);
    }

    @Transactional
    public int markAllRead(Long userId) { return repository.markAllSeen(userId); }
}
