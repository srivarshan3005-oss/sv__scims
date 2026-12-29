package com.scims.util;

import com.scims.entity.ComplaintLifecycle;
import com.scims.entity.ComplaintStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class UtilTest {
    @Test void limiterBlocksOverLimitAndResetsAfterWindow() {
        long[] now = {0};
        FixedWindowLimiter l = new FixedWindowLimiter(60_000, () -> now[0]);
        assertTrue(l.tryAcquire("ip", 2)); assertTrue(l.tryAcquire("ip", 2));
        assertFalse(l.tryAcquire("ip", 2));
        assertEquals(60, l.retryAfterSeconds("ip"));
        assertTrue(l.tryAcquire("other", 2));
        now[0] = 60_001;
        assertTrue(l.tryAcquire("ip", 2));
    }

    @Test void similarityRanksRelatedComplaintsAboveUnrelated() {
        double related = TextSimilarity.score("Pothole on Main", "Main Junction", null, null, "Large pothole Main", "Main Junction", null, null);
        double unrelated = TextSimilarity.score("Garbage", "Park gate", null, null, "Water leak", "School", null, null);
        assertTrue(related >= 0.5); assertTrue(unrelated < 0.2);
    }

    @Test void closeGpsBoostsScoreAndHaversineIsSane() {
        assertTrue(TextSimilarity.score("zz", "x", 12.9716, 77.5946, "yy", "w", 12.97162, 77.59461) >= 0.7);
        assertEquals(111195, TextSimilarity.haversineMeters(0, 0, 0, 1), 200);
    }

    @Test void csvNeutralisesFormulasAndQuotes() {
        assertTrue(CsvUtil.cell("=cmd()").startsWith("'"));
        assertEquals("\"a,\"\"b\"\"\"", CsvUtil.cell("a,\"b\""));
        assertEquals("", CsvUtil.cell(null));
    }

    @Test void imageSnifferRejectsNonImages() {
        assertEquals("image/png", ImageSniffer.detect(new byte[]{(byte) 0x89, 'P', 'N', 'G', 0, 0, 0, 0, 0, 0, 0, 0}));
        assertEquals("image/jpeg", ImageSniffer.detect(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0, 0, 0, 0, 0, 0, 0, 0, 0}));
        assertNull(ImageSniffer.detect(new byte[]{'M', 'Z', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0}));
        assertNull(ImageSniffer.detect(new byte[]{1, 2}));
    }

    @Test void referenceNumberFormat() {
        assertEquals("SCIMS-2026-000123", ReferenceNumbers.of(123L, LocalDateTime.of(2026, 1, 1, 0, 0)));
    }

    @Test void lifecycleRules() {
        assertTrue(ComplaintLifecycle.isAllowed(ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS));
        assertFalse(ComplaintLifecycle.isAllowed(ComplaintStatus.CLOSED, ComplaintStatus.PENDING));
        assertFalse(ComplaintLifecycle.isAllowed(ComplaintStatus.PENDING, ComplaintStatus.PENDING));
        assertTrue(ComplaintLifecycle.isOpen(ComplaintStatus.IN_PROGRESS));
    }

    @Test void slaDefaults() {
        assertEquals(24, SlaDefaults.hours("URGENT")); assertEquals(336, SlaDefaults.hours("LOW"));
    }
}
