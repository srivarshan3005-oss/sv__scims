package com.scims.entity;

import java.util.EnumSet;
import java.util.Set;

/** Allowed staff-driven status transitions. Citizen reopen/confirm have their own rules. */
public final class ComplaintLifecycle {
    private ComplaintLifecycle() {}
    public static Set<ComplaintStatus> allowedFrom(ComplaintStatus from) {
        switch (from) {
            case PENDING:     return EnumSet.of(ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED);
            case IN_PROGRESS: return EnumSet.of(ComplaintStatus.PENDING, ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED);
            case RESOLVED:    return EnumSet.of(ComplaintStatus.CLOSED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.PENDING);
            case REJECTED:    return EnumSet.of(ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS);
            default:          return EnumSet.noneOf(ComplaintStatus.class); // CLOSED is terminal
        }
    }
    public static boolean isAllowed(ComplaintStatus from, ComplaintStatus to) { return allowedFrom(from).contains(to); }
    public static boolean isOpen(ComplaintStatus s) { return s == ComplaintStatus.PENDING || s == ComplaintStatus.IN_PROGRESS; }
}
