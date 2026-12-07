package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.Issue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface IssueRepository extends JpaRepository<Issue, Long> {
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"assignee"})
    List<Issue> findTop100ByStoreStoreIdAndCreatedAtGreaterThanEqualOrderByCreatedAtDesc(
            Long storeId, LocalDateTime from);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"assignee"})
    List<Issue> findTop100ByStoreStoreIdAndStatusInOrderByCreatedAtAsc(
            Long storeId, List<com.example.storeflow_back.entity.IssueStatus> statuses);

    long countByStoreStoreIdAndStatusIn(Long storeId, List<com.example.storeflow_back.entity.IssueStatus> statuses);
    long countByStoreStoreIdAndStatusInAndPriority(Long storeId,
            List<com.example.storeflow_back.entity.IssueStatus> statuses, String priority);
    long countByStoreStoreIdAndStatusInAndAssigneeIsNull(Long storeId,
            List<com.example.storeflow_back.entity.IssueStatus> statuses);
    long countByStoreStoreIdAndCreatedAtGreaterThanEqual(Long storeId, LocalDateTime from);

    @Query("""
            SELECT i FROM Issue i
            WHERE i.store.storeId = :storeId
              AND (:status IS NULL OR i.status = :status)
              AND (:type IS NULL OR i.issueType = :type)
              AND (:categoryId IS NULL OR i.category.categoryId = :categoryId)
              AND (:query IS NULL OR lower(i.title) LIKE lower(concat('%', cast(:query as string), '%'))
                   OR lower(i.content) LIKE lower(concat('%', cast(:query as string), '%'))
                   OR lower(coalesce(i.location, '')) LIKE lower(concat('%', cast(:query as string), '%')))
            ORDER BY i.createdAt DESC
            """)
    List<Issue> search(@Param("storeId") Long storeId,
                       @Param("status") com.example.storeflow_back.entity.IssueStatus status,
                       @Param("type") com.example.storeflow_back.entity.IssueType type,
                       @Param("categoryId") Long categoryId,
                       @Param("query") String query);

    Optional<Issue> findByIssueIdAndStoreStoreId(Long issueId, Long storeId);

    @Query("""
            SELECT i FROM Issue i
            WHERE i.priority = 'HIGH'
              AND i.status IN (com.example.storeflow_back.entity.IssueStatus.OPEN, com.example.storeflow_back.entity.IssueStatus.IN_PROGRESS)
              AND (i.urgentNotifiedAt IS NULL OR i.urgentNotifiedAt < :threshold)
            """)
    List<Issue> findUrgentIssuesNeedingEscalation(@Param("threshold") LocalDateTime threshold);
}
