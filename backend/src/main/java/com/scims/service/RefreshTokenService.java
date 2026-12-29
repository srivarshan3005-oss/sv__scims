package com.scims.service;

import com.scims.dto.response.JwtResponse;
import com.scims.entity.RefreshToken;
import com.scims.entity.User;
import com.scims.repository.RefreshTokenRepository;
import com.scims.repository.UserRepository;
import com.scims.security.JwtUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

/**
 * Refresh-token rotation and revocation.
 * - Each refresh token is single-use: refreshing revokes it and issues a new one.
 * - Presenting an already-used token after the grace window is treated as theft and revokes every token of that user.
 * - Revoking everything (logout-all, password change) also bumps users.token_version, which invalidates live access tokens.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RefreshTokenService {

    /** Two browser tabs may legitimately refresh with the same token within this window; that is not theft. */
    static final long REUSE_GRACE_SECONDS = 10;

    private final RefreshTokenRepository refreshTokenRepository;
    private final UserRepository userRepository;
    private final JwtUtils jwtUtils;
    private final AuditService auditService;

    @Value("${app.jwt.refresh-expiration-days:7}")
    private long refreshDays = 7;

    private final SecureRandom random = new SecureRandom();

    @Transactional
    public String issue(Long userId) { return issue(userId, null, null); }

    /** Same as issue(userId) but remembers which device (user agent / IP) holds the token, for session management. */
    @Transactional
    public String issue(Long userId, String userAgent, String ip) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        RefreshToken rt = new RefreshToken();
        rt.setUserId(userId);
        rt.setTokenHash(sha256(raw));
        LocalDateTime now = LocalDateTime.now();
        rt.setCreatedAt(now);
        rt.setExpiresAt(now.plusDays(Math.max(1, refreshDays)));
        rt.setUserAgent(trim(userAgent, 255));
        rt.setIpAddress(trim(ip, 64));
        rt.setLastUsedAt(now);
        refreshTokenRepository.save(rt);
        return raw;
    }

    @Transactional(noRollbackFor = BadCredentialsException.class)
    public JwtResponse refresh(String raw) {
        RefreshToken rt = refreshTokenRepository.findByTokenHash(sha256(raw))
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));
        LocalDateTime now = LocalDateTime.now();
        if (rt.getRevokedAt() != null) {
            if (rt.getRevokedAt().isBefore(now.minusSeconds(REUSE_GRACE_SECONDS))) {
                revokeAllForUser(rt.getUserId());   // also invalidates live access tokens
                auditService.recordAs(rt.getUserId(), null, "REFRESH_TOKEN_REUSE", "USER", rt.getUserId(), null, null);
                log.warn("Refresh token reuse detected for user #{}; all refresh tokens revoked", rt.getUserId());
            }
            throw new BadCredentialsException("Invalid refresh token");
        }
        if (rt.getExpiresAt().isBefore(now)) {
            throw new BadCredentialsException("Refresh token expired");
        }
        User user = userRepository.findById(rt.getUserId())
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            refreshTokenRepository.revokeAllForUser(user.getId());
            throw new BadCredentialsException("Account is disabled");
        }
        // Atomic single-use: only one concurrent caller wins the rotation.
        if (refreshTokenRepository.revokeIfActive(rt.getId(), now) != 1) {
            throw new BadCredentialsException("Invalid refresh token");
        }
        String newRaw = issue(user.getId(), rt.getUserAgent(), rt.getIpAddress());
        return buildResponse(user, jwtUtils.generateTokenFromEmail(user.getEmail(), user.getTokenVersion()), newRaw);
    }

    @Transactional
    public void logout(String raw) {
        refreshTokenRepository.findByTokenHash(sha256(raw)).ifPresent(rt -> {
            // Deleted, not marked: only rotation leaves a revoked row, so only rotated tokens count as reuse.
            if (rt.getRevokedAt() == null) {
                refreshTokenRepository.delete(rt);
                auditService.recordAs(rt.getUserId(), null, "LOGOUT", "USER", rt.getUserId(), null, null);
            }
        });
    }

    /** Sign the user out everywhere: revoke all refresh tokens and invalidate all outstanding access tokens. */
    @Transactional
    public void revokeAllForUser(Long userId) {
        userRepository.findById(userId).ifPresent(u -> {
            u.setTokenVersion(u.getTokenVersion() + 1);
            userRepository.save(u);
        });
        refreshTokenRepository.revokeAllForUser(userId);
    }

    @Transactional
    public void logoutAll(Long userId, String email) {
        revokeAllForUser(userId);
        auditService.recordAs(userId, email, "LOGOUT_ALL", "USER", userId, null, null);
    }

    public JwtResponse buildResponse(User user, String accessToken, String refreshToken) {
        return JwtResponse.builder()
                .token(accessToken)
                .type("Bearer")
                .refreshToken(refreshToken)
                .expiresInSeconds(jwtUtils.getExpirationSeconds())
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .role(user.getRole().getName())
                .departmentId(user.getDepartment() != null ? user.getDepartment().getId() : null)
                .departmentName(user.getDepartment() != null ? user.getDepartment().getName() : null)
                .preferredLanguage(user.getPreferredLanguage())
                .build();
    }

    @Scheduled(cron = "0 30 3 * * *")
    @Transactional
    public void purgeExpired() {
        refreshTokenRepository.deleteExpiredBefore(LocalDateTime.now().minusDays(1));
    }

    private static String trim(String v, int max) {
        if (v == null) return null;
        return v.length() > max ? v.substring(0, max) : v;
    }

    static String sha256(String raw) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(64);
            for (byte b : d) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
