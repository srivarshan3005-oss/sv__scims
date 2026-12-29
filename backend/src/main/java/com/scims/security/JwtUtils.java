package com.scims.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Date;

@Component
@Slf4j
public class JwtUtils {

    private static final int MIN_SECRET_BYTES = 32;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    /** Refuse to start with a missing, short or obviously placeholder secret instead of failing on the first login. */
    @jakarta.annotation.PostConstruct
    void validateSecret() {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES
                || jwtSecret.toLowerCase().contains("change-me") || jwtSecret.toLowerCase().contains("changeme")) {
            throw new IllegalStateException("JWT_SECRET must be set to at least " + MIN_SECRET_BYTES
                    + " random characters (run setup.ps1, or generate one yourself). Placeholder values are rejected.");
        }
    }

    @Value("${app.jwt.expiration}")
    private long jwtExpirationMs;

    /**
     * Use StandardCharsets.UTF_8 explicitly for deterministic byte encoding.
     * The secret in application.properties is 66 chars = 66 bytes in UTF-8,
     * which is well above the 32-byte (256-bit) minimum for HMAC-SHA256.
     * Previously used jwtSecret.getBytes() which relies on platform default
     * encoding — explicit UTF_8 is safer and portable.
     */
    private Key getSigningKey() {
        byte[] keyBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateToken(Authentication authentication) {
        UserDetailsImpl userPrincipal = (UserDetailsImpl) authentication.getPrincipal();
        return generateTokenFromEmail(userPrincipal.getUsername(), userPrincipal.getTokenVersion());
    }

    public long getExpirationSeconds() { return jwtExpirationMs / 1000; }

    /** Token version claim; tokens issued before V4 have no claim and count as version 0. */
    public int getTokenVersion(String token) {
        Object v = Jwts.parserBuilder().setSigningKey(getSigningKey()).requireIssuer("scims").build()
                .parseClaimsJws(token).getBody().get("tv");
        return v instanceof Number ? ((Number) v).intValue() : 0;
    }

    public String generateTokenFromEmail(String email, int tokenVersion) {
        return Jwts.builder()
                .setSubject(email)
                .claim("tv", tokenVersion)
                .setIssuer("scims")
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + jwtExpirationMs))
                .signWith(getSigningKey(), SignatureAlgorithm.HS256)
                .compact();
    }

    public String getEmailFromToken(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .requireIssuer("scims")
                .build()
                .parseClaimsJws(token)
                .getBody()
                .getSubject();
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .requireIssuer("scims")
                .build()
                .parseClaimsJws(token);
            return true;
        } catch (MalformedJwtException e) {
            log.error("Invalid JWT token: {}", e.getMessage());
        } catch (ExpiredJwtException e) {
            log.error("JWT token is expired: {}", e.getMessage());
        } catch (UnsupportedJwtException e) {
            log.error("JWT token is unsupported: {}", e.getMessage());
        } catch (io.jsonwebtoken.JwtException e) {
            log.error("JWT rejected: {}", e.getMessage());   // bad signature, missing/incorrect issuer, ...
        } catch (IllegalArgumentException e) {
            log.error("JWT claims string is empty: {}", e.getMessage());
        }
        return false;
    }
}
