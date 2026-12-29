package com.scims.dto.response;

import java.time.LocalDateTime;

public record NotificationResponse(Long id, String type, String title, String message,
                                   Long complaintId, boolean read, LocalDateTime createdAt) {}
