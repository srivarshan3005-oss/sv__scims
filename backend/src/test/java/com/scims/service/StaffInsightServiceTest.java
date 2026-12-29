package com.scims.service;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class StaffInsightServiceTest {
    @Test void aggregateRowsBecomeAMap() {
        Map<Long, Long> m = StaffInsightService.toMap(List.of(new Object[]{5L, 3L}, new Object[]{7, 1L}));
        assertEquals(3L, m.get(5L));
        assertEquals(1L, m.get(7L));
        assertEquals(2, m.size());
    }
}
