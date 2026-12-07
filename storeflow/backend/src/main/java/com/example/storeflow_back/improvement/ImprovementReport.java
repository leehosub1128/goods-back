package com.example.storeflow_back.improvement;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ImprovementReport(
        Inputs inputs,
        Aggregates aggregates,
        List<Recommendation> recommendations,
        Instant generatedAt
) {
    public record Inputs(LocalDate from, LocalDate to) {
    }

    public record Aggregates(
            long totalIssues,
            long previousIssues,
            long lowStockItems,
            long pendingRequests
    ) {
    }

    public record Recommendation(String code, String title, String description) {
    }
}
