package com.scims.service;

import com.scims.entity.ComplaintStatus;
import com.scims.entity.Priority;
import com.scims.exception.BadRequestException;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Normalised complaint filter shared by the list and map endpoints so both always agree on what a filter means.
 * {@code departmentId} is set by the caller from the authenticated principal for Sub Admins, never from client input.
 */
public record ComplaintFilter(ComplaintStatus status, Long categoryId, Long departmentId, Priority priority,
                              LocalDateTime createdFrom, LocalDateTime createdBefore, String search,
                              boolean archived, boolean withCoordinates) {

    public static ComplaintFilter parse(String status, Long categoryId, Long departmentId, String priority,
                                        LocalDate from, LocalDate to, String search,
                                        boolean archived, boolean withCoordinates) {
        ComplaintStatus st = null;
        if (status != null && !status.isBlank()) {
            try { st = ComplaintStatus.valueOf(status.trim().toUpperCase()); }
            catch (IllegalArgumentException e) { throw new BadRequestException("Invalid status filter: " + status); }
        }
        Priority pr = null;
        if (priority != null && !priority.isBlank()) {
            try { pr = Priority.valueOf(priority.trim().toUpperCase()); }
            catch (IllegalArgumentException e) { throw new BadRequestException("Invalid priority filter: " + priority); }
        }
        if (from != null && to != null && from.isAfter(to)) throw new BadRequestException("'from' must not be after 'to'");
        String q = search == null || search.isBlank() ? null : search.trim();
        if (q != null && q.length() > 100) q = q.substring(0, 100);
        return new ComplaintFilter(st,
                categoryId != null && categoryId > 0 ? categoryId : null,
                departmentId != null && departmentId > 0 ? departmentId : null,
                pr,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.plusDays(1).atStartOfDay(),
                q, archived, withCoordinates);
    }
}
