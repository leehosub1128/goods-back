package com.example.storeflow_back.analytics;

import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.IssueType;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
@RequiredArgsConstructor
public class AnalyticsRepository {
    private final JdbcClient jdbc;

    public List<IssueRow> findIssues(Long storeId, LocalDateTime from, LocalDateTime to) {
        return jdbc.sql("""
                        SELECT i.issue_id, s.store_id, s.name AS store_name, i.issue_type, i.status,
                               i.location, item.inventory_item_id, item.name AS item_name, i.created_at
                        FROM issue i
                        JOIN store s ON s.store_id = i.store_id
                        LEFT JOIN inventory_item item ON item.inventory_item_id = i.inventory_item_id
                        WHERE i.store_id = :storeId AND i.created_at >= :from AND i.created_at < :to
                        ORDER BY i.created_at, i.issue_id
                        """)
                .param("storeId", storeId)
                .param("from", from)
                .param("to", to)
                .query((result, row) -> new IssueRow(
                        result.getLong("issue_id"),
                        result.getLong("store_id"),
                        result.getString("store_name"),
                        IssueType.valueOf(result.getString("issue_type")),
                        IssueStatus.valueOf(result.getString("status")),
                        result.getString("location"),
                        result.getObject("inventory_item_id", Long.class),
                        result.getString("item_name"),
                        result.getTimestamp("created_at").toLocalDateTime()))
                .list();
    }

    public record IssueRow(long issueId, long storeId, String storeName, IssueType type, IssueStatus status,
                           String location, Long inventoryItemId, String inventoryItemName,
                           LocalDateTime createdAt) {
    }
}
