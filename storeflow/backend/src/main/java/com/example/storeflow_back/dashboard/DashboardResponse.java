package com.example.storeflow_back.dashboard;

import com.example.storeflow_back.analytics.AnalyticsResponse;
import com.example.storeflow_back.improvement.ImprovementReport;

import java.time.YearMonth;
import java.util.List;

public record DashboardResponse(
        YearMonth month,
        Totals overall,
        List<StoreSummary> stores
) {
    public record Totals(
            long unresolvedIssues,
            long staleIssues,
            long lowStockItems,
            long recommendedOrderQuantity,
            long pendingRequests,
            long approvedMinutes,
            long estimatedPreTaxKrw
    ) {
        public static final Totals ZERO = new Totals(0, 0, 0, 0, 0, 0, 0);

        public Totals add(Totals other) {
            return new Totals(
                    unresolvedIssues + other.unresolvedIssues,
                    staleIssues + other.staleIssues,
                    lowStockItems + other.lowStockItems,
                    recommendedOrderQuantity + other.recommendedOrderQuantity,
                    pendingRequests + other.pendingRequests,
                    approvedMinutes + other.approvedMinutes,
                    estimatedPreTaxKrw + other.estimatedPreTaxKrw
            );
        }
    }

    public record StoreSummary(
            Long storeId,
            String storeName,
            Totals totals,
            AnalyticsResponse analytics,
            ImprovementReport improvement
    ) {
    }
}
