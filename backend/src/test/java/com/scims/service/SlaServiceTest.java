package com.scims.service;

import com.scims.repository.SlaPolicyRepository;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SlaServiceTest {
    private final SlaPolicyRepository repository = mock(SlaPolicyRepository.class);
    private final SlaService service = new SlaService(repository, mock(AuditService.class));

    @Test void lookaheadFollowsTheLongestConfiguredWarningWindow() {
        when(repository.maxActiveWarnBeforeHours()).thenReturn(120);
        assertEquals(120, service.warningLookaheadHours());
    }

    @Test void lookaheadNeverDropsBelowTheBuiltInDefault() {
        when(repository.maxActiveWarnBeforeHours()).thenReturn(0);
        assertEquals(SlaService.BUILT_IN_WARN_HOURS, service.warningLookaheadHours());
        when(repository.maxActiveWarnBeforeHours()).thenReturn(2);
        assertEquals(SlaService.BUILT_IN_WARN_HOURS, service.warningLookaheadHours());
    }
}
