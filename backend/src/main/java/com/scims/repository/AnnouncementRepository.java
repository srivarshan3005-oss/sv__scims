package com.scims.repository;

import com.scims.entity.Announcement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {
    Page<Announcement> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("SELECT a FROM Announcement a WHERE a.published = true AND (a.publishAt IS NULL OR a.publishAt <= :now) " +
           "AND (a.expiresAt IS NULL OR a.expiresAt > :now) AND a.audience IN :audiences ORDER BY a.createdAt DESC")
    List<Announcement> findActive(@Param("now") LocalDateTime now, @Param("audiences") Collection<String> audiences, Pageable pageable);
}
