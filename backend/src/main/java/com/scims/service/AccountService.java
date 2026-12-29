package com.scims.service;

import com.scims.entity.AccountToken;
import com.scims.entity.RefreshToken;
import com.scims.entity.User;
import com.scims.entity.UserPreference;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.exception.TooManyRequestsException;
import com.scims.repository.AccountTokenRepository;
import com.scims.repository.RefreshTokenRepository;
import com.scims.repository.UserPreferenceRepository;
import com.scims.repository.UserRepository;
import com.scims.util.FixedWindowLimiter;
import com.scims.util.PasswordPolicy;
import com.scims.util.TokenHasher;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

/** Password recovery, password and e-mail change, e-mail verification, profile, sessions and deactivation. */
@Service
@RequiredArgsConstructor
public class AccountService {
    public record SessionView(Long id, String device, String ip, LocalDateTime signedInAt, LocalDateTime lastUsedAt) {}
    public record Prefs(boolean inApp, boolean email, boolean status, boolean assignment, boolean escalation) {}
    public record Profile(Long id, String fullName, String email, boolean emailVerified, String phone, String address,
                          String preferredLanguage, String role, Long departmentId, String departmentName) {}

    private final UserRepository userRepository;
    private final AccountTokenRepository tokenRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;
    private final AuditService auditService;
    private final MailService mailService;

    @Value("${app.account.reset-minutes:30}") private long resetMinutes = 30;
    @Value("${app.account.verify-hours:48}") private long verifyHours = 48;
    @Value("${app.public-url:http://localhost:3000}") private String publicUrl = "http://localhost:3000";

    /** At most 3 reset e-mails per address per hour, so the endpoint cannot be used to mail-bomb someone. */
    private final FixedWindowLimiter resetLimiter = new FixedWindowLimiter(60 * 60_000L);

    // ---------- password recovery ----------

    /** Always returns normally: the caller cannot learn whether the address has an account. */
    @Transactional
    public void forgotPassword(String email) {
        if (email == null || email.isBlank()) return;
        String key = email.trim().toLowerCase(Locale.ROOT);
        if (!resetLimiter.tryAcquire("reset:" + key, 3)) return;
        userRepository.findByEmail(key).filter(u -> Boolean.TRUE.equals(u.getIsActive())).ifPresent(u -> {
            tokenRepository.deleteUnusedFor(u.getId(), AccountToken.PASSWORD_RESET);
            String raw = issue(u.getId(), AccountToken.PASSWORD_RESET, null, LocalDateTime.now().plusMinutes(resetMinutes));
            String link = publicUrl + "/reset-password?token=" + raw;
            mailService.send(u.getEmail(), "SCIMS password reset",
                    "A password reset was requested for your SCIMS account.\n\nOpen this link within " + resetMinutes
                            + " minutes to choose a new password:\n" + link + "\n\nIf you did not ask for this, ignore this message.");
            auditService.recordAs(u.getId(), u.getEmail(), "PASSWORD_RESET_REQUESTED", "USER", u.getId(), null, null);
        });
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        AccountToken t = requireToken(rawToken, AccountToken.PASSWORD_RESET);
        User u = userRepository.findById(t.getUserId()).orElseThrow(() -> new BadRequestException("This link is invalid or has expired."));
        requirePolicy(newPassword, u);
        if (tokenRepository.consume(t.getId(), LocalDateTime.now()) != 1) throw new BadRequestException("This link is invalid or has expired.");
        u.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(u);
        refreshTokenService.revokeAllForUser(u.getId());
        auditService.recordAs(u.getId(), u.getEmail(), "PASSWORD_RESET_COMPLETED", "USER", u.getId(), null, null);
    }

    // ---------- password / e-mail change ----------

    @Transactional
    public void changePassword(Long userId, String current, String newPassword) {
        User u = load(userId);
        if (!passwordEncoder.matches(current, u.getPassword())) {
            auditService.recordAs(u.getId(), u.getEmail(), "PASSWORD_CHANGE_REJECTED", "USER", u.getId(), null, null);
            throw new BadRequestException("Current password is incorrect.");
        }
        if (passwordEncoder.matches(newPassword, u.getPassword())) throw new BadRequestException("Choose a password you have not used here before.");
        requirePolicy(newPassword, u);
        u.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(u);
        refreshTokenService.revokeAllForUser(u.getId());   // every device must sign in again
        auditService.recordAs(u.getId(), u.getEmail(), "PASSWORD_CHANGED", "USER", u.getId(), null, null);
    }

    /** Sends a confirmation link to the NEW address; the e-mail only changes when that link is opened. */
    @Transactional
    public void requestEmailChange(Long userId, String password, String newEmail) {
        User u = load(userId);
        if (!passwordEncoder.matches(password, u.getPassword())) throw new BadRequestException("Password is incorrect.");
        String target = newEmail.trim().toLowerCase(Locale.ROOT);
        if (target.equalsIgnoreCase(u.getEmail())) throw new BadRequestException("That is already your e-mail address.");
        if (userRepository.existsByEmail(target)) throw new BadRequestException("That e-mail address is already in use.");
        tokenRepository.deleteUnusedFor(u.getId(), AccountToken.EMAIL_CHANGE);
        String raw = issue(u.getId(), AccountToken.EMAIL_CHANGE, target, LocalDateTime.now().plusHours(verifyHours));
        mailService.send(target, "Confirm your new SCIMS e-mail address",
                "Open this link to confirm " + target + " as your SCIMS e-mail address:\n" + publicUrl + "/verify-email?token=" + raw);
        auditService.recordAs(u.getId(), u.getEmail(), "EMAIL_CHANGE_REQUESTED", "USER", u.getId(), null, null);
    }

    @Transactional
    public void requestVerification(Long userId) {
        User u = load(userId);
        if (Boolean.TRUE.equals(u.getEmailVerified())) return;
        tokenRepository.deleteUnusedFor(u.getId(), AccountToken.EMAIL_VERIFY);
        String raw = issue(u.getId(), AccountToken.EMAIL_VERIFY, null, LocalDateTime.now().plusHours(verifyHours));
        mailService.send(u.getEmail(), "Verify your SCIMS e-mail address",
                "Open this link to verify your e-mail address:\n" + publicUrl + "/verify-email?token=" + raw);
    }

    /** Handles both EMAIL_VERIFY and EMAIL_CHANGE links. */
    @Transactional
    public void verifyEmail(String rawToken) {
        AccountToken t = tokenRepository.findByTokenHash(TokenHasher.sha256(rawToken == null ? "" : rawToken))
                .filter(x -> x.getUsedAt() == null && x.getExpiresAt().isAfter(LocalDateTime.now()))
                .filter(x -> !AccountToken.PASSWORD_RESET.equals(x.getPurpose()))
                .orElseThrow(() -> new BadRequestException("This link is invalid or has expired."));
        User u = load(t.getUserId());
        if (AccountToken.EMAIL_CHANGE.equals(t.getPurpose())) {
            if (userRepository.existsByEmailAndIdNot(t.getNewEmail(), u.getId())) throw new BadRequestException("That e-mail address is already in use.");
            if (tokenRepository.consume(t.getId(), LocalDateTime.now()) != 1) throw new BadRequestException("This link is invalid or has expired.");
            String old = u.getEmail();
            u.setEmail(t.getNewEmail());
            u.setEmailVerified(true);
            userRepository.save(u);
            refreshTokenService.revokeAllForUser(u.getId());   // access tokens are keyed to the old address
            auditService.recordAs(u.getId(), t.getNewEmail(), "EMAIL_CHANGED", "USER", u.getId(), old, t.getNewEmail());
        } else {
            if (tokenRepository.consume(t.getId(), LocalDateTime.now()) != 1) throw new BadRequestException("This link is invalid or has expired.");
            u.setEmailVerified(true);
            userRepository.save(u);
            auditService.recordAs(u.getId(), u.getEmail(), "EMAIL_VERIFIED", "USER", u.getId(), null, null);
        }
    }

    // ---------- profile ----------

    @Transactional(readOnly = true)
    public Profile profile(Long userId) {
        User u = load(userId);
        return new Profile(u.getId(), u.getFullName(), u.getEmail(), Boolean.TRUE.equals(u.getEmailVerified()), u.getPhone(), u.getAddress(),
                u.getPreferredLanguage(), u.getRole().getName(),
                u.getDepartment() == null ? null : u.getDepartment().getId(),
                u.getDepartment() == null ? null : u.getDepartment().getName());
    }

    /** Name, phone, address and language only. E-mail, role and department can never be changed here. */
    @Transactional
    public Profile updateProfile(Long userId, String fullName, String phone, String address, String language) {
        User u = load(userId);
        if (fullName != null && !fullName.isBlank()) u.setFullName(fullName.trim());
        if (phone != null) u.setPhone(phone.isBlank() ? null : phone.trim());
        if (address != null) u.setAddress(address.isBlank() ? null : address.trim());
        if (language != null && !language.isBlank()) {
            if (!List.of("en", "ta").contains(language)) throw new BadRequestException("Unsupported language.");
            u.setPreferredLanguage(language);
        }
        userRepository.save(u);
        auditService.recordAs(u.getId(), u.getEmail(), "PROFILE_UPDATED", "USER", u.getId(), null, null);
        return profile(userId);
    }

    // ---------- sessions ----------

    @Transactional(readOnly = true)
    public List<SessionView> sessions(Long userId) {
        return refreshTokenRepository.findActiveByUser(userId, LocalDateTime.now()).stream()
                .map(r -> new SessionView(r.getId(), describeDevice(r.getUserAgent()), r.getIpAddress(), r.getCreatedAt(), r.getLastUsedAt()))
                .toList();
    }

    @Transactional
    public void revokeSession(Long userId, Long sessionId) {
        RefreshToken r = refreshTokenRepository.findById(sessionId).filter(x -> x.getUserId().equals(userId))
                .orElseThrow(() -> new ResourceNotFoundException("Session not found"));
        refreshTokenRepository.delete(r);
        auditService.recordAs(userId, null, "SESSION_REVOKED", "USER", userId, null, null);
    }

    static String describeDevice(String ua) {
        if (ua == null || ua.isBlank()) return "Unknown device";
        String os = ua.contains("Windows") ? "Windows" : ua.contains("Android") ? "Android" : (ua.contains("iPhone") || ua.contains("iPad")) ? "iOS"
                : ua.contains("Mac OS") ? "macOS" : ua.contains("Linux") ? "Linux" : "Unknown OS";
        String br = ua.contains("Edg/") ? "Edge" : ua.contains("Firefox/") ? "Firefox" : ua.contains("Chrome/") ? "Chrome"
                : ua.contains("Safari/") ? "Safari" : "Browser";
        return br + " on " + os;
    }

    // ---------- notification preferences ----------

    @Transactional(readOnly = true)
    public Prefs prefs(Long userId) {
        UserPreference p = preferenceRepository.findById(userId).orElseGet(UserPreference::new);
        return new Prefs(p.isNotifyInApp(), p.isNotifyEmail(), p.isNotifyStatus(), p.isNotifyAssign(), p.isNotifyEscalate());
    }

    @Transactional
    public Prefs savePrefs(Long userId, Prefs in) {
        UserPreference p = preferenceRepository.findById(userId).orElseGet(() -> { UserPreference n = new UserPreference(); n.setUserId(userId); return n; });
        p.setNotifyInApp(in.inApp()); p.setNotifyEmail(in.email()); p.setNotifyStatus(in.status());
        p.setNotifyAssign(in.assignment()); p.setNotifyEscalate(in.escalation());
        preferenceRepository.save(p);
        return prefs(userId);
    }

    // ---------- deactivation ----------

    @Transactional
    public void deactivateOwnAccount(Long userId, String password) {
        User u = load(userId);
        if (!passwordEncoder.matches(password, u.getPassword())) throw new BadRequestException("Password is incorrect.");
        if ("ROLE_ADMIN".equals(u.getRole().getName()) && userRepository.countActiveAdmins() <= 1)
            throw new BadRequestException("You are the only active Admin. Invite another Admin before deactivating this account.");
        u.setIsActive(false);
        u.setDeactivatedAt(LocalDateTime.now());
        userRepository.save(u);
        refreshTokenService.revokeAllForUser(u.getId());
        auditService.recordAs(u.getId(), u.getEmail(), "ACCOUNT_DEACTIVATED", "USER", u.getId(), null, null);
    }

    // ---------- helpers ----------

    private String issue(Long userId, String purpose, String newEmail, LocalDateTime expires) {
        String raw = TokenHasher.newToken();
        AccountToken t = new AccountToken();
        t.setUserId(userId); t.setPurpose(purpose); t.setTokenHash(TokenHasher.sha256(raw)); t.setNewEmail(newEmail);
        t.setCreatedAt(LocalDateTime.now()); t.setExpiresAt(expires);
        tokenRepository.save(t);
        return raw;
    }

    private AccountToken requireToken(String raw, String purpose) {
        return tokenRepository.findByTokenHash(TokenHasher.sha256(raw == null ? "" : raw))
                .filter(x -> purpose.equals(x.getPurpose()) && x.getUsedAt() == null && x.getExpiresAt().isAfter(LocalDateTime.now()))
                .orElseThrow(() -> new BadRequestException("This link is invalid or has expired."));
    }

    private void requirePolicy(String password, User u) {
        List<String> weak = PasswordPolicy.violations(password, u.getEmail(), u.getFullName());
        if (!weak.isEmpty()) throw new BadRequestException(PasswordPolicy.describe(weak));
    }

    private User load(Long id) {
        return userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id));
    }
}
