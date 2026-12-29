package com.scims.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/** Lightweight marker data for the staff map. No reporter identity, no free-text description. */
public record MapPointResponse(Long id, String referenceNumber, String title, String status, String priority,
                               String categoryName, Long departmentId, String departmentName, String location,
                               String landmark, Double latitude, Double longitude, Double gpsAccuracy,
                               String locationSource, LocalDateTime createdAt, boolean overdue) {

    /** @param truncated true when more complaints matched than {@code limit}; the UI asks the user to narrow the filter */
    public record Page(List<MapPointResponse> points, int limit, boolean truncated) {}
}
