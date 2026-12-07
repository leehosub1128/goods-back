package com.example.storeflow_back.dashboard;

import com.example.storeflow_back.analytics.AnalyticsResponse;
import com.example.storeflow_back.analytics.AnalyticsService;
import com.example.storeflow_back.dto.InventoryDto.InventoryItemResponse;
import com.example.storeflow_back.dto.StoreDto.StoreResponse;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.improvement.ImprovementReport;
import com.example.storeflow_back.improvement.ImprovementService;
import com.example.storeflow_back.service.InventoryService;
import com.example.storeflow_back.service.MemberService;
import com.example.storeflow_back.service.StoreService;
import com.example.storeflow_back.service.WorkforceService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class DashboardService {
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final MemberService members;
    private final StoreService stores;
    private final DashboardRepository repository;
    private final InventoryService inventory;
    private final WorkforceService workforce;
    private final AnalyticsService analytics;
    private final ImprovementService improvements;
    private final Clock clock;

    @Autowired
    public DashboardService(
            MemberService members,
            StoreService stores,
            DashboardRepository repository,
            InventoryService inventory,
            WorkforceService workforce,
            AnalyticsService analytics,
            ImprovementService improvements
    ) {
        this(members, stores, repository, inventory, workforce, analytics, improvements, Clock.system(SEOUL));
    }

    DashboardService(
            MemberService members,
            StoreService stores,
            DashboardRepository repository,
            InventoryService inventory,
            WorkforceService workforce,
            AnalyticsService analytics,
            ImprovementService improvements,
            Clock clock
    ) {
        this.members = members;
        this.stores = stores;
        this.repository = repository;
        this.inventory = inventory;
        this.workforce = workforce;
        this.analytics = analytics;
        this.improvements = improvements;
        this.clock = clock;
    }

    public DashboardResponse dashboard(Long memberId, YearMonth month) {
        if (members.getMyInfo(memberId).role() != MemberRole.OWNER) {
            throw new AccessDeniedException("Only OWNER accounts can view the multi-store dashboard.");
        }
        List<DashboardResponse.StoreSummary> summaries = stores.getStores(memberId).stream()
                .filter(StoreResponse::owner)
                .map(store -> summarize(memberId, store, month))
                .toList();
        DashboardResponse.Totals overall = summaries.stream()
                .map(DashboardResponse.StoreSummary::totals)
                .reduce(DashboardResponse.Totals.ZERO, DashboardResponse.Totals::add);
        return new DashboardResponse(month, overall, summaries);
    }

    private DashboardResponse.StoreSummary summarize(Long memberId, StoreResponse store, YearMonth month) {
        LocalDate from = month.atDay(1);
        LocalDate to = month.atEndOfMonth();
        LocalDateTime staleCutoff = LocalDateTime.now(clock).minusDays(7);
        DashboardRepository.IssueTotals issueTotals = repository.issueTotals(store.storeId(), staleCutoff);
        List<InventoryItemResponse> lowStock = inventory.getInventoryItems(memberId, store.storeId()).stream()
                .filter(item -> item.currentQuantity() <= item.reorderPoint())
                .toList();
        long pending = workforce.getRequests(memberId, store.storeId()).stream()
                .filter(request -> request.status() == WorkforceRequestStatus.PENDING)
                .count();
        var payroll = workforce.getMonthlyPayroll(memberId, store.storeId(), month);
        AnalyticsResponse storeAnalytics = analytics.getIssueAnalytics(memberId, store.storeId(), from, to);
        ImprovementReport improvement = improvements.recommendations(memberId, store.storeId(), from, to);
        DashboardResponse.Totals totals = new DashboardResponse.Totals(
                issueTotals.unresolved(),
                issueTotals.stale(),
                lowStock.size(),
                lowStock.stream().mapToLong(InventoryItemResponse::recommendedOrderQuantity).sum(),
                pending,
                payroll.approvedMinutes(),
                payroll.estimatedPreTaxKrw()
        );
        return new DashboardResponse.StoreSummary(
                store.storeId(), store.name(), totals, storeAnalytics, improvement);
    }
}
