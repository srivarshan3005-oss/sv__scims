package com.scims.service.impl;

import com.scims.dto.request.LoginRequest;
import com.scims.dto.request.RegisterRequest;
import com.scims.dto.response.JwtResponse;
import com.scims.dto.response.UserResponse;
import com.scims.entity.Department;
import com.scims.entity.Role;
import com.scims.entity.User;
import com.scims.exception.BadRequestException;
import com.scims.repository.RoleRepository;
import com.scims.repository.UserRepository;
import com.scims.security.JwtUtils;
import com.scims.security.UserDetailsImpl;
import com.scims.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;
    private final com.scims.service.AuditService auditService;
    private final com.scims.service.RefreshTokenService refreshTokenService;

    /** Failed sign-ins per account (not per IP) so a botnet cannot guess one password from many addresses. */
    private final com.scims.util.FixedWindowLimiter failedLogins = new com.scims.util.FixedWindowLimiter(15 * 60_000L);
    @org.springframework.beans.factory.annotation.Value("${app.auth.max-failed-per-15min:8}")
    private int maxFailedPer15Min = 8;

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 600_000)
    public void evictFailedLogins() { failedLogins.evictExpired(); }

    @Override
    public JwtResponse login(LoginRequest request) {
        Authentication authentication;
        String acct = "acct:" + (request.getEmail() == null ? "" : request.getEmail().trim().toLowerCase());
        if (failedLogins.isBlocked(acct, maxFailedPer15Min)) {
            auditService.recordAs(null, request.getEmail(), "LOGIN_BLOCKED", "USER", null, null, null);
            throw new com.scims.exception.TooManyRequestsException("Too many failed sign-in attempts. Please wait a few minutes and try again.");
        }
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword()));
        } catch (org.springframework.security.core.AuthenticationException e) {
            failedLogins.tryAcquire(acct, Integer.MAX_VALUE);   // counts the failure
            auditService.recordAs(null, request.getEmail(), "LOGIN_FAILED", "USER", null, null, null);
            throw e;
        }
        failedLogins.reset(acct);
        UserDetailsImpl principal = (UserDetailsImpl) authentication.getPrincipal();
        String accountRole = principal.getAuthorities().stream().findFirst().map(a -> a.getAuthority()).orElse("");
        if (request.getPortal() != null && !request.getPortal().isBlank() && !portalMatches(request.getPortal(), accountRole)) {
            auditService.recordAs(principal.getId(), principal.getUsername(), "LOGIN_WRONG_PORTAL", "USER", principal.getId(), null, request.getPortal());
            throw new BadRequestException("This account is not a " + portalLabel(request.getPortal()) + " account. Please use the correct sign-in page.");
        }
        SecurityContextHolder.getContext().setAuthentication(authentication);
        String jwt = jwtUtils.generateToken(authentication);
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        auditService.recordAs(userDetails.getId(), userDetails.getUsername(), "LOGIN_SUCCESS", "USER", userDetails.getId(), null, null);
        userRepository.findById(userDetails.getId()).ifPresent(u -> { u.setLastLoginAt(java.time.LocalDateTime.now()); userRepository.save(u); });
        String role = userDetails.getAuthorities().stream()
                .findFirst()
                .map(a -> a.getAuthority())
                .orElse("");

        // Department name isn't on UserDetailsImpl (only the id is, to keep
        // the JWT principal small) — look it up once here for the response
        // the frontend uses to label "My Department" on the Sub Admin UI.
        String departmentName = null;
        if (userDetails.getDepartmentId() != null) {
            departmentName = userRepository.findById(userDetails.getId())
                    .map(User::getDepartment)
                    .map(Department::getName)
                    .orElse(null);
        }

        return JwtResponse.builder()
                .token(jwt)
                .refreshToken(refreshTokenService.issue(userDetails.getId(), com.scims.util.ClientInfo.userAgent(), com.scims.util.ClientInfo.ip()))
                .expiresInSeconds(jwtUtils.getExpirationSeconds())
                .type("Bearer")
                .id(userDetails.getId())
                .fullName(userDetails.getFullName())
                .email(userDetails.getUsername())
                .role(role)
                .departmentId(userDetails.getDepartmentId())
                .departmentName(departmentName)
                .preferredLanguage(userRepository.findById(userDetails.getId()).map(User::getPreferredLanguage).orElse("en"))
                .build();
    }

    static boolean portalMatches(String portal, String role) {
        switch (portal.trim().toUpperCase(java.util.Locale.ROOT)) {
            case "CITIZEN": return "ROLE_CITIZEN".equals(role);
            case "ADMIN": return "ROLE_ADMIN".equals(role);
            case "SUB_ADMIN": return "ROLE_SUB_ADMIN".equals(role);
            default: return false;
        }
    }

    static String portalLabel(String portal) {
        switch (portal.trim().toUpperCase(java.util.Locale.ROOT)) {
            case "ADMIN": return "Admin";
            case "SUB_ADMIN": return "Sub Admin";
            default: return "Citizen";
        }
    }

    @Override
    public JwtResponse refresh(String refreshToken) { return refreshTokenService.refresh(refreshToken); }

    @Override
    public void logout(String refreshToken) { refreshTokenService.logout(refreshToken); }

    @Override
    public void logoutAll(Long userId, String email) { refreshTokenService.logoutAll(userId, email); }

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BadRequestException("Email is already registered: " + request.getEmail());
        }
        java.util.List<String> weak = com.scims.util.PasswordPolicy.violations(request.getPassword(), request.getEmail(), request.getFullName());
        if (!weak.isEmpty()) throw new BadRequestException(com.scims.util.PasswordPolicy.describe(weak));
        Role citizenRole = roleRepository.findByName("ROLE_CITIZEN")
                .orElseThrow(() -> new BadRequestException("Default role not found"));
        User user = User.builder()
                .fullName(request.getFullName())
                .email(request.getEmail().trim().toLowerCase(java.util.Locale.ROOT))
                .password(passwordEncoder.encode(request.getPassword()))
                .phone(request.getPhone())
                .address(request.getAddress())
                .preferredLanguage("ta".equals(request.getPreferredLanguage()) ? "ta" : "en")
                .isActive(true)
                .role(citizenRole)
                .build();
        User saved = userRepository.save(user);
        auditService.recordAs(saved.getId(), saved.getEmail(), "USER_REGISTERED", "USER", saved.getId(), null, null);
        return UserResponse.builder()
                .id(saved.getId())
                .fullName(saved.getFullName())
                .email(saved.getEmail())
                .phone(saved.getPhone())
                .address(saved.getAddress())
                .isActive(saved.getIsActive())
                .role(saved.getRole().getName())
                .createdAt(saved.getCreatedAt())
                .build();
    }
}
