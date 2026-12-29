package com.scims.repository;

import com.scims.entity.SavedFilter;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedFilterRepository extends JpaRepository<SavedFilter, Long> {
    List<SavedFilter> findByUserIdAndScopeOrderByNameAsc(Long userId, String scope);
    long countByUserIdAndScope(Long userId, String scope);
    boolean existsByUserIdAndScopeAndName(Long userId, String scope, String name);
    Optional<SavedFilter> findByIdAndUserId(Long id, Long userId);
}
