package com.example.storeflow_back.dashboard;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
@RequiredArgsConstructor
public class DashboardRepository {
    private final JdbcClient jdbc;

    public IssueTotals issueTotals(Long storeId, LocalDateTime staleCutoff) {
        return jdbc.sql("""
                        SELECT count(*) FILTER (WHERE status IN ('OPEN', 'IN_PROGRESS')) AS unresolved,
                               count(*) FILTER (WHERE status IN ('OPEN', 'IN_PROGRESS')
                                                AND updated_at <= :staleCutoff) AS stale
                        FROM issue
                        WHERE store_id = :storeId
                        """)
                .param("storeId", storeId)
                .param("staleCutoff", staleCutoff)
                .query((result, row) -> new IssueTotals(
                        result.getLong("unresolved"), result.getLong("stale")))
                .single();
    }

    public record IssueTotals(long unresolved, long stale) {
    }
}
