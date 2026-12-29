package com.scims.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
@EnableScheduling
@RequiredArgsConstructor
@Slf4j
public class SlaScheduler {
    private final SlaProcessingService processing;
    private final AtomicBoolean running = new AtomicBoolean(false); // blocks overlapping runs in one JVM

    @Value("${app.sla.scan-interval-ms:300000}")
    private long interval; // documented for operators; the annotation below reads the same property

    @Scheduled(fixedDelayString = "${app.sla.scan-interval-ms:300000}", initialDelayString = "60000")
    public void scan() {
        if (!running.compareAndSet(false, true)) return;
        try { processing.process(LocalDateTime.now()); }
        catch (RuntimeException e) { log.error("SLA scan failed: {}", e.toString()); }
        finally { running.set(false); }
    }
}
