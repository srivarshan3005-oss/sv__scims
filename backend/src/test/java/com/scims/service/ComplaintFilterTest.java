package com.scims.service;

import com.scims.entity.ComplaintStatus;
import com.scims.entity.Priority;
import com.scims.exception.BadRequestException;
import com.scims.repository.ComplaintSpecs;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class ComplaintFilterTest {
    @Test void parsesAndNormalises() {
        ComplaintFilter f = ComplaintFilter.parse(" in_progress ", 0L, -4L, "high", LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31), "  pothole ", false, true);
        assertEquals(ComplaintStatus.IN_PROGRESS, f.status());
        assertNull(f.categoryId());
        assertNull(f.departmentId());
        assertEquals(Priority.HIGH, f.priority());
        assertEquals(LocalDate.of(2026, 2, 1).atStartOfDay(), f.createdBefore());   // 'to' is inclusive
        assertEquals("pothole", f.search());
        assertTrue(f.withCoordinates());
    }
    @Test void blankValuesMeanNoFilter() {
        ComplaintFilter f = ComplaintFilter.parse("", null, null, " ", null, null, "  ", false, false);
        assertNull(f.status()); assertNull(f.priority()); assertNull(f.search());
    }
    @Test void invalidInputIsRejected() {
        assertThrows(BadRequestException.class, () -> ComplaintFilter.parse("NOPE", null, null, null, null, null, null, false, false));
        assertThrows(BadRequestException.class, () -> ComplaintFilter.parse(null, null, null, "SEVERE", null, null, null, false, false));
        assertThrows(BadRequestException.class, () -> ComplaintFilter.parse(null, null, null, null, LocalDate.of(2026, 2, 1), LocalDate.of(2026, 1, 1), null, false, false));
    }
    @Test void likeWildcardsAreEscaped() {
        assertEquals("100!% sure!_ok!!", ComplaintSpecs.escapeLike("100% sure_ok!"));
    }
}
