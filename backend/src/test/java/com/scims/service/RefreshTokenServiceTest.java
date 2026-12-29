package com.scims.service;

import com.scims.dto.response.JwtResponse;
import com.scims.entity.RefreshToken;
import com.scims.entity.Role;
import com.scims.entity.User;
import com.scims.repository.RefreshTokenRepository;
import com.scims.repository.UserRepository;
import com.scims.security.JwtUtils;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

/** Unit tests of the rotation / reuse rules. They use mocks, so they are NOT evidence of database behaviour. */
class RefreshTokenServiceTest {

    private RefreshTokenRepository tokens;
    private UserRepository users;
    private JwtUtils jwt;
    private RefreshTokenService service;

    @BeforeEach
    void setUp() {
        tokens = mock(RefreshTokenRepository.class);
        users = mock(UserRepository.class);
        jwt = mock(JwtUtils.class);
        service = new RefreshTokenService(tokens, users, jwt, mock(AuditService.class));
    }

    private RefreshToken stored(LocalDateTime expires, LocalDateTime revoked) {
        RefreshToken rt = new RefreshToken();
        rt.setId(5L);
        rt.setUserId(9L);
        rt.setExpiresAt(expires);
        rt.setRevokedAt(revoked);
        return rt;
    }

    private User activeUser(boolean active) {
        User u = new User();
        u.setId(9L);
        u.setEmail("c@example.com");
        u.setFullName("Citizen");
        u.setIsActive(active);
        Role r = new Role();
        r.setName("ROLE_CITIZEN");
        u.setRole(r);
        u.setTokenVersion(3);
        return u;
    }

    @Test
    void unknownTokenIsRejected() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.empty());
        assertThrows(BadCredentialsException.class, () -> service.refresh("nope"));
    }

    @Test
    void reuseAfterGraceRevokesEverySessionOfTheUser() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(
                stored(LocalDateTime.now().plusDays(1), LocalDateTime.now().minusMinutes(5))));
        assertThrows(BadCredentialsException.class, () -> service.refresh("old"));
        verify(tokens).revokeAllForUser(9L);
    }

    @Test
    void reuseInsideGraceWindowIsRejectedWithoutRevokingEverything() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(
                stored(LocalDateTime.now().plusDays(1), LocalDateTime.now().minusSeconds(2))));
        assertThrows(BadCredentialsException.class, () -> service.refresh("old"));
        verify(tokens, never()).revokeAllForUser(anyLong());
    }

    @Test
    void expiredTokenIsRejected() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(stored(LocalDateTime.now().minusSeconds(1), null)));
        assertThrows(BadCredentialsException.class, () -> service.refresh("x"));
        verify(tokens, never()).revokeIfActive(anyLong(), any());
    }

    @Test
    void deactivatedAccountCannotRefreshAndLosesItsTokens() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(stored(LocalDateTime.now().plusDays(1), null)));
        when(users.findById(9L)).thenReturn(Optional.of(activeUser(false)));
        assertThrows(BadCredentialsException.class, () -> service.refresh("x"));
        verify(tokens).revokeAllForUser(9L);
        verify(jwt, never()).generateTokenFromEmail(any(), anyInt());
    }

    @Test
    void successfulRefreshRotatesTheTokenAndCarriesTheTokenVersion() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(stored(LocalDateTime.now().plusDays(1), null)));
        when(users.findById(9L)).thenReturn(Optional.of(activeUser(true)));
        when(tokens.revokeIfActive(eq(5L), any())).thenReturn(1);
        when(jwt.generateTokenFromEmail("c@example.com", 3)).thenReturn("access");

        JwtResponse r = service.refresh("valid");

        assertEquals("access", r.getToken());
        assertNotNull(r.getRefreshToken());
        assertNotEquals("valid", r.getRefreshToken());
        assertEquals("ROLE_CITIZEN", r.getRole());
        verify(tokens).save(any(RefreshToken.class));
    }

    @Test
    void losingTheAtomicRotationRaceIsRejected() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(stored(LocalDateTime.now().plusDays(1), null)));
        when(users.findById(9L)).thenReturn(Optional.of(activeUser(true)));
        when(tokens.revokeIfActive(eq(5L), any())).thenReturn(0);
        assertThrows(BadCredentialsException.class, () -> service.refresh("valid"));
        verify(tokens, never()).save(any(RefreshToken.class));
    }

    @Test
    void revokeAllBumpsTheTokenVersion() {
        User u = activeUser(true);
        when(users.findById(9L)).thenReturn(Optional.of(u));
        service.revokeAllForUser(9L);
        assertEquals(4, u.getTokenVersion());
        verify(users).save(u);
        verify(tokens).revokeAllForUser(9L);
    }

    @Test
    void reuseAfterGraceAlsoInvalidatesLiveAccessTokens() {
        User u = activeUser(true);
        when(users.findById(9L)).thenReturn(Optional.of(u));
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(
                stored(LocalDateTime.now().plusDays(1), LocalDateTime.now().minusMinutes(5))));
        assertThrows(BadCredentialsException.class, () -> service.refresh("old"));
        assertEquals(4, u.getTokenVersion());
    }

    @Test
    void logoutDeletesAnActiveTokenSoItIsNeverMistakenForReuse() {
        RefreshToken rt = stored(LocalDateTime.now().plusDays(1), null);
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(rt));
        service.logout("x");
        verify(tokens).delete(rt);
    }

    @Test
    void logoutKeepsARotatedTokenForReuseDetection() {
        when(tokens.findByTokenHash(any())).thenReturn(Optional.of(
                stored(LocalDateTime.now().plusDays(1), LocalDateTime.now().minusMinutes(1))));
        service.logout("x");
        verify(tokens, never()).delete(any(RefreshToken.class));
    }
}
