package com.scims.util;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TokenHasherTest {
    @Test void tokensAreLongRandomAndUrlSafe() {
        String a = TokenHasher.newToken(), b = TokenHasher.newToken();
        assertNotEquals(a, b);
        assertTrue(a.length() >= 43);
        assertTrue(a.matches("[A-Za-z0-9_-]+"));
    }
    @Test void hashIsStableHexAndNotTheToken() {
        String h = TokenHasher.sha256("abc");
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", h);
        assertTrue(TokenHasher.sameHash(h, TokenHasher.sha256("abc")));
        assertFalse(TokenHasher.sameHash(h, TokenHasher.sha256("abd")));
        assertFalse(TokenHasher.sameHash(null, h));
    }
}
