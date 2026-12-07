package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.IssueComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface IssueCommentRepository extends JpaRepository<IssueComment, Long> {
    @Modifying
    @Query("DELETE FROM IssueComment comment WHERE comment.issue.issueId = :issueId")
    int deleteAllByIssueId(Long issueId);
}
