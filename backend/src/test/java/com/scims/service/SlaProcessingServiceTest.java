package com.scims.service;

import com.scims.entity.*;
import com.scims.repository.ComplaintRepository;
import com.scims.repository.EscalationEventRepository;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class SlaProcessingServiceTest {
    private final ComplaintRepository complaints = mock(ComplaintRepository.class);
    private final EscalationEventRepository events = mock(EscalationEventRepository.class);
    private final SlaService sla = mock(SlaService.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final AuditService audit = mock(AuditService.class);
    private final SlaProcessingService svc = new SlaProcessingService(complaints, events, sla, notifications, audit);
    private final LocalDateTime now = LocalDateTime.of(2026, 6, 10, 12, 0);

    private Complaint overdue() {
        Complaint c = new Complaint();
        c.setId(7L); c.setPriority(Priority.HIGH); c.setCreatedAt(now.minusDays(5)); c.setSlaDueAt(now.minusHours(2));
        User u = new User(); u.setId(3L); c.setUser(u);
        Department d = Department.builder().id(9L).name("Roads").build(); c.setDepartment(d);
        return c;
    }

    @Test void escalatesOverdueComplaintOnceAndNotifies() {
        Complaint c = overdue();
        when(complaints.findDueSoonNotWarned(any(), any(), any())).thenReturn(List.of());
        when(complaints.findOverdueNotEscalated(any(), eq(now))).thenReturn(List.of(c));
        when(complaints.findLongOverdueLevelOne(any(), any())).thenReturn(List.of());
        when(sla.resolve(9L, Priority.HIGH)).thenReturn(SlaPolicy.builder().escalationEnabled(true).warnBeforeHours(4).build());
        when(complaints.bumpEscalation(7L, 0, 1)).thenReturn(1);

        SlaProcessingService.Result r = svc.process(now);

        assertEquals(1, r.escalatedLevel1());
        verify(events).save(any(EscalationEvent.class));
        verify(notifications).notifyDepartment(eq(9L), eq(NotificationService.ESCALATED), anyString(), anyString(), eq(7L));
        verify(notifications).notifySuperAdmins(eq(NotificationService.ESCALATED), anyString(), anyString(), eq(7L));
    }

    @Test void doesNothingWhenAnotherInstanceAlreadyEscalated() {
        Complaint c = overdue();
        when(complaints.findDueSoonNotWarned(any(), any(), any())).thenReturn(List.of());
        when(complaints.findOverdueNotEscalated(any(), any())).thenReturn(List.of(c));
        when(complaints.findLongOverdueLevelOne(any(), any())).thenReturn(List.of());
        when(sla.resolve(any(), any())).thenReturn(SlaPolicy.builder().escalationEnabled(true).build());
        when(complaints.bumpEscalation(7L, 0, 1)).thenReturn(0);   // conditional UPDATE lost the race

        assertEquals(0, svc.process(now).escalatedLevel1());
        verifyNoInteractions(events, notifications);
    }

    @Test void respectsPoliciesWithEscalationDisabled() {
        Complaint c = overdue();
        when(complaints.findDueSoonNotWarned(any(), any(), any())).thenReturn(List.of());
        when(complaints.findOverdueNotEscalated(any(), any())).thenReturn(List.of(c));
        when(complaints.findLongOverdueLevelOne(any(), any())).thenReturn(List.of());
        when(sla.resolve(any(), any())).thenReturn(SlaPolicy.builder().escalationEnabled(false).build());
        assertEquals(0, svc.process(now).escalatedLevel1());
        verify(complaints, never()).bumpEscalation(anyLong(), anyInt(), anyInt());
    }

    private Complaint dueIn(Duration d) {
        Complaint c = overdue();
        c.setSlaDueAt(now.plus(d));
        return c;
    }

    @Test void warnsWhenWarningWindowIsLongerThan72Hours() {
        Complaint c = dueIn(Duration.ofHours(100));   // beyond the old fixed 72h look-ahead
        when(sla.warningLookaheadHours()).thenReturn(120);
        when(complaints.findDueSoonNotWarned(any(), eq(now), eq(now.plusHours(120)))).thenReturn(List.of(c));
        when(complaints.findOverdueNotEscalated(any(), any())).thenReturn(List.of());
        when(complaints.findLongOverdueLevelOne(any(), any())).thenReturn(List.of());
        when(sla.resolve(9L, Priority.HIGH)).thenReturn(SlaPolicy.builder().warnBeforeHours(120).escalationEnabled(true).build());
        when(complaints.markWarned(7L)).thenReturn(1);

        assertEquals(1, svc.process(now).warned());
        verify(complaints).findDueSoonNotWarned(any(), eq(now), eq(now.plusHours(120)));
        verify(notifications).notifyDepartment(eq(9L), eq(NotificationService.SLA_WARNING), anyString(), anyString(), eq(7L));
    }

    @Test void doesNotWarnBeforeThePolicysOwnWindowOpens() {
        Complaint c = dueIn(Duration.ofHours(100));   // returned by the wide query, but this policy warns only 48h ahead
        when(sla.warningLookaheadHours()).thenReturn(120);
        when(complaints.findDueSoonNotWarned(any(), any(), any())).thenReturn(List.of(c));
        when(complaints.findOverdueNotEscalated(any(), any())).thenReturn(List.of());
        when(complaints.findLongOverdueLevelOne(any(), any())).thenReturn(List.of());
        when(sla.resolve(9L, Priority.HIGH)).thenReturn(SlaPolicy.builder().warnBeforeHours(48).escalationEnabled(true).build());

        assertEquals(0, svc.process(now).warned());
        verify(complaints, never()).markWarned(anyLong());
        verifyNoInteractions(notifications);
    }
}
