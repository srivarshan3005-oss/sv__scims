package com.scims.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Request bodies for the account and enrollment endpoints. Nothing here carries a role or department. */
public final class AccountRequests {
    private AccountRequests() {}

    public record Forgot(@NotBlank @Email String email) {}

    public record Reset(@NotBlank String token, @NotBlank @Size(min = 10, max = 64) String newPassword) {}

    public record ChangePassword(@NotBlank String currentPassword, @NotBlank @Size(min = 10, max = 64) String newPassword) {}

    public record ChangeEmail(@NotBlank String password, @NotBlank @Email @Size(max = 150) String newEmail) {}

    public record Token(@NotBlank String token) {}

    public record Password(@NotBlank String password) {}

    public record ProfileUpdate(@Size(min = 2, max = 100) String fullName,
                                @Pattern(regexp = "^$|^[0-9]{10}$", message = "Phone must be 10 digits") String phone,
                                @Size(max = 500) String address,
                                @Size(max = 5) String preferredLanguage) {}

    public record Prefs(boolean inApp, boolean email, boolean status, boolean assignment, boolean escalation) {}

    /** Enrollment of an invited Admin / Sub Admin. The portal decides the expected role; the invitation decides the real one. */
    public record Enroll(@NotBlank String token,
                         @NotBlank @Size(min = 2, max = 100) String fullName,
                         @NotBlank @Email @Size(max = 150) String email,
                         @NotBlank @Size(min = 10, max = 64) String password,
                         @Pattern(regexp = "^$|^[0-9]{10}$", message = "Phone must be 10 digits") String phone,
                         String portal) {}

    public record Bootstrap(@NotBlank String token,
                            @NotBlank @Size(min = 2, max = 100) String fullName,
                            @NotBlank @Email @Size(max = 150) String email,
                            @NotBlank @Size(min = 10, max = 64) String password,
                            @Pattern(regexp = "^$|^[0-9]{10}$", message = "Phone must be 10 digits") String phone) {}

    public record Invite(@NotBlank String role, Long departmentId, @Email @Size(max = 150) String email) {}
}
