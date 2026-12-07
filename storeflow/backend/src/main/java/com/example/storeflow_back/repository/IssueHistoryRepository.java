package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.IssueHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface IssueHistoryRepository extends JpaRepository<IssueHistory, Long> {
    List<IssueHistory> findByIssueIssueIdOrderByCreatedAtAscHistoryIdAsc(Long issueId);

    @Modifying
    @Query("DELETE FROM IssueHistory history WHERE history.issue.issueId = :issueId")
    int deleteAllByIssueId(Long issueId);
}
