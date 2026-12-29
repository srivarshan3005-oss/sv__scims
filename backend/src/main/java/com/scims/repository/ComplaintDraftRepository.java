package com.scims.repository;

import com.scims.entity.ComplaintDraft;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ComplaintDraftRepository extends JpaRepository<ComplaintDraft, Long> { }
