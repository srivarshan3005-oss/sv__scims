package com.scims.controller;

import com.scims.dto.request.AccountRequests;
import com.scims.dto.response.ApiResponse;
import com.scims.security.UserDetailsImpl;
import com.scims.service.EnrollmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Super Admin only (SecurityConfig: /admin/** requires ROLE_ADMIN). The one-time link is returned once, here, to the inviter. */
@RestController
@RequestMapping("/admin/invitations")
@RequiredArgsConstructor
public class AdminInvitationController {
    private final EnrollmentService enrollment;

    @GetMapping
    public ResponseEntity<ApiResponse<List<EnrollmentService.InvitationView>>> list() {
        return ResponseEntity.ok(ApiResponse.success("OK", enrollment.list()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<EnrollmentService.Created>> create(@AuthenticationPrincipal UserDetailsImpl me,
                                                                         @Valid @RequestBody AccountRequests.Invite r) {
        String role = "ADMIN".equalsIgnoreCase(r.role()) ? "ROLE_ADMIN" : "SUB_ADMIN".equalsIgnoreCase(r.role()) ? "ROLE_SUB_ADMIN" : r.role();
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Invitation created", enrollment.invite(me.getId(), role, r.departmentId(), r.email())));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> revoke(@PathVariable Long id) {
        enrollment.revoke(id);
        return ResponseEntity.ok(ApiResponse.success("Invitation revoked", null));
    }
}
