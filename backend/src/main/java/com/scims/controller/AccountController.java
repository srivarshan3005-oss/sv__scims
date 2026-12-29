package com.scims.controller;

import com.scims.dto.request.AccountRequests;
import com.scims.dto.response.ApiResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.AccountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Self-service account management for every signed-in role. The user id always comes from the token, never the URL. */
@RestController
@RequestMapping("/account")
@RequiredArgsConstructor
public class AccountController {
    private final AccountService accounts;

    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<AccountService.Profile>> profile(@AuthenticationPrincipal UserDetailsImpl me) {
        return ResponseEntity.ok(ApiResponse.success("OK", accounts.profile(me.getId())));
    }

    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<AccountService.Profile>> update(@AuthenticationPrincipal UserDetailsImpl me,
                                                                      @Valid @RequestBody AccountRequests.ProfileUpdate r) {
        return ResponseEntity.ok(ApiResponse.success("Profile updated",
                accounts.updateProfile(me.getId(), r.fullName(), r.phone(), r.address(), r.preferredLanguage())));
    }

    @PutMapping("/password")
    public ResponseEntity<ApiResponse<Void>> password(@AuthenticationPrincipal UserDetailsImpl me,
                                                      @Valid @RequestBody AccountRequests.ChangePassword r) {
        accounts.changePassword(me.getId(), r.currentPassword(), r.newPassword());
        return ResponseEntity.ok(ApiResponse.success("Password changed. Sign in again on every device.", null));
    }

    @PostMapping("/email/change")
    public ResponseEntity<ApiResponse<Void>> changeEmail(@AuthenticationPrincipal UserDetailsImpl me,
                                                         @Valid @RequestBody AccountRequests.ChangeEmail r) {
        accounts.requestEmailChange(me.getId(), r.password(), r.newEmail());
        return ResponseEntity.ok(ApiResponse.success("Check the new address for a confirmation link.", null));
    }

    @PostMapping("/email/verify-request")
    public ResponseEntity<ApiResponse<Void>> verifyRequest(@AuthenticationPrincipal UserDetailsImpl me) {
        accounts.requestVerification(me.getId());
        return ResponseEntity.ok(ApiResponse.success("Verification link sent if e-mail is configured.", null));
    }

    @GetMapping("/sessions")
    public ResponseEntity<ApiResponse<List<AccountService.SessionView>>> sessions(@AuthenticationPrincipal UserDetailsImpl me) {
        return ResponseEntity.ok(ApiResponse.success("OK", accounts.sessions(me.getId())));
    }

    @DeleteMapping("/sessions/{id}")
    public ResponseEntity<ApiResponse<Void>> revoke(@AuthenticationPrincipal UserDetailsImpl me, @PathVariable Long id) {
        accounts.revokeSession(me.getId(), id);
        return ResponseEntity.ok(ApiResponse.success("Session ended", null));
    }

    @GetMapping("/notification-preferences")
    public ResponseEntity<ApiResponse<AccountService.Prefs>> prefs(@AuthenticationPrincipal UserDetailsImpl me) {
        return ResponseEntity.ok(ApiResponse.success("OK", accounts.prefs(me.getId())));
    }

    @PutMapping("/notification-preferences")
    public ResponseEntity<ApiResponse<AccountService.Prefs>> savePrefs(@AuthenticationPrincipal UserDetailsImpl me,
                                                                       @Valid @RequestBody AccountRequests.Prefs r) {
        return ResponseEntity.ok(ApiResponse.success("Saved", accounts.savePrefs(me.getId(),
                new AccountService.Prefs(r.inApp(), r.email(), r.status(), r.assignment(), r.escalation()))));
    }

    @PostMapping("/deactivate")
    public ResponseEntity<ApiResponse<Void>> deactivate(@AuthenticationPrincipal UserDetailsImpl me,
                                                        @Valid @RequestBody AccountRequests.Password r) {
        accounts.deactivateOwnAccount(me.getId(), r.password());
        return ResponseEntity.ok(ApiResponse.success("Account deactivated", null));
    }
}
