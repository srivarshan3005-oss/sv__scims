package com.scims.util;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PagingTest {
    @Test void negativePageBecomesZero() { assertEquals(0, Paging.page(-5)); assertEquals(3, Paging.page(3)); }
    @Test void sizeIsClamped() {
        assertEquals(10, Paging.size(0));
        assertEquals(10, Paging.size(-1));
        assertEquals(100, Paging.size(1_000_000));
        assertEquals(25, Paging.size(25));
    }
}
