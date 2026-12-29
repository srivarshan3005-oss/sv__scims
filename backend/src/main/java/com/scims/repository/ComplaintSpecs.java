package com.scims.repository;

import com.scims.entity.Complaint;
import com.scims.service.ComplaintFilter;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Criteria-based filtering (no "? IS NULL OR" tricks, and user text is LIKE-escaped). */
public final class ComplaintSpecs {
    private ComplaintSpecs() {}
    private static final char ESC = '!';

    public static String escapeLike(String s) {
        return s.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }

    public static Specification<Complaint> of(ComplaintFilter f) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (f.status() != null) p.add(cb.equal(root.get("status"), f.status()));
            if (f.priority() != null) p.add(cb.equal(root.get("priority"), f.priority()));
            if (f.categoryId() != null) p.add(cb.equal(root.get("category").get("id"), f.categoryId()));
            if (f.departmentId() != null) p.add(cb.equal(root.get("department").get("id"), f.departmentId()));
            if (f.createdFrom() != null) p.add(cb.greaterThanOrEqualTo(root.<LocalDateTime>get("createdAt"), f.createdFrom()));
            if (f.createdBefore() != null) p.add(cb.lessThan(root.<LocalDateTime>get("createdAt"), f.createdBefore()));
            if (f.search() != null) {
                String like = "%" + escapeLike(f.search().toLowerCase(Locale.ROOT)) + "%";
                p.add(cb.or(
                        cb.like(cb.lower(root.<String>get("title")), like, ESC),
                        cb.like(cb.lower(root.<String>get("location")), like, ESC),
                        cb.like(cb.lower(root.<String>get("landmark")), like, ESC)));
            }
            p.add(f.archived() ? cb.isNotNull(root.get("archivedAt")) : cb.isNull(root.get("archivedAt")));
            if (f.withCoordinates()) {
                p.add(cb.isNotNull(root.get("latitude")));
                p.add(cb.isNotNull(root.get("longitude")));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
    }
}
