package com.scims.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class RefreshRequest {
    @NotBlank(message = "Refresh token is required")
    @Size(max = 200, message = "Refresh token is invalid")
    private String refreshToken;
}
