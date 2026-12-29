package com.scims.controller;

import com.scims.dto.request.LoginRequest;
import com.scims.dto.request.RegisterRequest;
import com.scims.dto.response.ApiResponse;
import com.scims.dto.response.JwtResponse;
import com.scims.dto.response.UserResponse;
import com.scims.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final com.scims.service.AccountService accountService;
    private final com.scims.service.EnrollmentService enrollmentService;

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<JwtResponse>> login(
            @Valid @RequestBody LoginRequest request) {
        JwtResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.success("Login successful", response));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<JwtResponse>> refresh(
            @Valid @RequestBody com.scims.dto.request.RefreshRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Token refreshed", authService.refresh(request.getRefreshToken())));
    }

    /** Revokes the given refresh token. Always 200 so it cannot be used to probe for valid tokens. */
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @Valid @RequestBody com.scims.dto.request.RefreshRequest request) {
        authService.logout(request.getRefreshToken());
        return ResponseEntity.ok(ApiResponse.success("Signed out", null));
    }

    /** Signs the caller out on every device: revokes all refresh tokens and invalidates all access tokens. */
    @PostMapping("/logout-all")
    public ResponseEntity<ApiResponse<Void>> logoutAll(
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.scims.security.UserDetailsImpl user) {
        if (user == null) throw new org.springframework.security.authentication.BadCredentialsException("Not authenticated");
        authService.logoutAll(user.getId(), user.getUsername());
        return ResponseEntity.ok(ApiResponse.success("Signed out on all devices", null));
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<UserResponse>> register(
            @Valid @RequestBody RegisterRequest request) {
        UserResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Registration successful", response));
    }

    // ---- password recovery (always answers the same way) ----

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@Valid @RequestBody com.scims.dto.request.AccountRequests.Forgot r) {
        accountService.forgotPassword(r.email());
        return ResponseEntity.ok(ApiResponse.success("If that address has an account, a reset link has been sent.", null));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody com.scims.dto.request.AccountRequests.Reset r) {
        accountService.resetPassword(r.token(), r.newPassword());
        return ResponseEntity.ok(ApiResponse.success("Password updated. Please sign in.", null));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(@Valid @RequestBody com.scims.dto.request.AccountRequests.Token r) {
        accountService.verifyEmail(r.token());
        return ResponseEntity.ok(ApiResponse.success("E-mail confirmed.", null));
    }

    // ---- Admin / Sub Admin enrollment (invitation only; role and department come from the invitation) ----

    @GetMapping("/enroll/check")
    public ResponseEntity<ApiResponse<com.scims.service.EnrollmentService.Info>> checkInvitation(@RequestParam("token") String token) {
        return ResponseEntity.ok(ApiResponse.success("Invitation valid", enrollmentService.describe(token)));
    }

    @PostMapping("/enroll")
    public ResponseEntity<ApiResponse<Void>> enroll(@Valid @RequestBody com.scims.dto.request.AccountRequests.Enroll r) {
        String expected = "ADMIN".equalsIgnoreCase(r.portal()) ? "ROLE_ADMIN" : "ROLE_SUB_ADMIN";
        enrollmentService.enroll(r.token(), expected, r.fullName(), r.email(), r.password(), r.phone());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Enrollment complete. You can sign in now.", null));
    }

    /** Tells the Admin enrollment page whether first-Admin setup is currently possible (no secrets involved). */
    @GetMapping("/bootstrap-status")
    public ResponseEntity<ApiResponse<java.util.Map<String, Boolean>>> bootstrapStatus() {
        return ResponseEntity.ok(ApiResponse.success("OK", java.util.Map.of("available", enrollmentService.bootstrapAvailable())));
    }

    @PostMapping("/bootstrap-admin")
    public ResponseEntity<ApiResponse<Void>> bootstrapAdmin(@Valid @RequestBody com.scims.dto.request.AccountRequests.Bootstrap r) {
        enrollmentService.bootstrapAdmin(r.token(), r.fullName(), r.email(), r.password(), r.phone());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("First Admin created. You can sign in now.", null));
    }
}
