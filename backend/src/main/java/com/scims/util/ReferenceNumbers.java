package com.scims.util;

import java.time.LocalDateTime;

public final class ReferenceNumbers {
    private ReferenceNumbers() {}
    public static String of(Long id, LocalDateTime createdAt) {
        int year = createdAt != null ? createdAt.getYear() : LocalDateTime.now().getYear();
        return String.format("SCIMS-%d-%06d", year, id == null ? 0 : id);
    }
}
