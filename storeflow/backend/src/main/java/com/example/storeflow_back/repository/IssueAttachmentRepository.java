package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.IssueAttachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface IssueAttachmentRepository extends JpaRepository<IssueAttachment, Long> {
    List<IssueAttachment> findByIssueIssueIdOrderByAttachmentId(Long issueId);
    Optional<IssueAttachment> findByAttachmentIdAndIssueIssueId(Long attachmentId, Long issueId);
    long countByIssueIssueId(Long issueId);

    @Query("SELECT attachment.storageKey FROM IssueAttachment attachment WHERE attachment.issue.issueId = :issueId")
    List<String> findStorageKeysByIssueId(Long issueId);

    @Modifying
    @Query("DELETE FROM IssueAttachment attachment WHERE attachment.issue.issueId = :issueId")
    int deleteAllByIssueId(Long issueId);
}
