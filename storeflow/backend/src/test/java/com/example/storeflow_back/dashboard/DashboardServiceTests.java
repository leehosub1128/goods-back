package com.example.storeflow_back.dashboard;

import com.example.storeflow_back.analytics.AnalyticsResponse;
import com.example.storeflow_back.analytics.AnalyticsService;
import com.example.storeflow_back.dto.InventoryDto.InventoryItemResponse;
import com.example.storeflow_back.dto.MemberDto.MemberResponse;
import com.example.storeflow_back.dto.StoreDto.StoreResponse;
import com.example.storeflow_back.dto.WorkforceDto.MonthlyPayrollResponse;
import com.example.storeflow_back.dto.WorkforceDto.WorkforceRequestResponse;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.entity.WorkforceRequestType;
import com.example.storeflow_back.improvement.ImprovementReport;
import com.example.storeflow_back.improvement.ImprovementService;
import com.example.storeflow_back.service.InventoryService;
import com.example.storeflow_back.service.MemberService;
import com.example.storeflow_back.service.StoreService;
import com.example.storeflow_back.service.WorkforceService;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class DashboardServiceTests {
    private static final YearMonth MONTH = YearMonth.of(2026, 8);
    private static final LocalDate FROM = MONTH.atDay(1);
    private static final LocalDate TO = MONTH.atEndOfMonth();
    private static final Clock CLOCK = Clock.fixed(
            Instant.parse("2026-08-10T03:00:00Z"), ZoneId.of("Asia/Seoul"));

    @Test
    void ownerDashboardIncludesOnlyOwnedStoresAndReconcilesOverallTotals() {
        // Given
        Fixture fixture = new Fixture();
        when(fixture.members.getMyInfo(1L)).thenReturn(member(1L, MemberRole.OWNER));
        when(fixture.stores.getStores(1L)).thenReturn(List.of(
                store(10L, 1L, "Alpha", true),
                store(20L, 1L, "Beta", true),
                store(30L, 2L, "Joined", false)));
        when(fixture.repository.issueTotals(10L, LocalDateTime.of(2026, 8, 3, 12, 0)))
                .thenReturn(new DashboardRepository.IssueTotals(2, 1));
        when(fixture.repository.issueTotals(20L, LocalDateTime.of(2026, 8, 3, 12, 0)))
                .thenReturn(new DashboardRepository.IssueTotals(1, 1));
        when(fixture.inventory.getInventoryItems(1L, 10L)).thenReturn(List.of(
                item(10L, 2, 10, 3, 8), item(10L, 5, 5, 3, 0)));
        when(fixture.inventory.getInventoryItems(1L, 20L)).thenReturn(List.of(
                item(20L, 1, 7, 1, 6)));
        when(fixture.workforce.getRequests(1L, 10L)).thenReturn(List.of(
                request(10L, WorkforceRequestStatus.PENDING),
                request(10L, WorkforceRequestStatus.APPROVED)));
        when(fixture.workforce.getRequests(1L, 20L)).thenReturn(List.of(
                request(20L, WorkforceRequestStatus.PENDING),
                request(20L, WorkforceRequestStatus.PENDING)));
        when(fixture.workforce.getMonthlyPayroll(1L, 10L, MONTH))
                .thenReturn(new MonthlyPayrollResponse(MONTH, 120, 40_000, List.of()));
        when(fixture.workforce.getMonthlyPayroll(1L, 20L, MONTH))
                .thenReturn(new MonthlyPayrollResponse(MONTH, 60, 21_000, List.of()));
        when(fixture.analytics.getIssueAnalytics(1L, 10L, FROM, TO)).thenReturn(analytics(3));
        when(fixture.analytics.getIssueAnalytics(1L, 20L, FROM, TO)).thenReturn(analytics(1));
        when(fixture.improvements.recommendations(1L, 10L, FROM, TO)).thenReturn(improvement(3));
        when(fixture.improvements.recommendations(1L, 20L, FROM, TO)).thenReturn(improvement(1));

        // When
        DashboardResponse result = fixture.service.dashboard(1L, MONTH);

        // Then
        assertEquals(new DashboardResponse.Totals(3, 2, 2, 14, 3, 180, 61_000), result.overall());
        assertEquals(List.of(10L, 20L), result.stores().stream()
                .map(DashboardResponse.StoreSummary::storeId).toList());
        assertEquals(result.overall(), result.stores().stream()
                .map(DashboardResponse.StoreSummary::totals)
                .reduce(DashboardResponse.Totals.ZERO, DashboardResponse.Totals::add));
        verify(fixture.repository, never()).issueTotals(org.mockito.ArgumentMatchers.eq(30L),
                org.mockito.ArgumentMatchers.any());
    }

    @Test
    void staffIsForbiddenBeforeStoreDataIsRead() {
        // Given
        Fixture fixture = new Fixture();
        when(fixture.members.getMyInfo(2L)).thenReturn(member(2L, MemberRole.STAFF));

        // When / Then
        assertThrows(AccessDeniedException.class, () -> fixture.service.dashboard(2L, MONTH));
        verifyNoInteractions(fixture.stores, fixture.repository, fixture.inventory,
                fixture.workforce, fixture.analytics, fixture.improvements);
    }

    @Test
    void ownerWithNoStoresReceivesValidEmptyDashboard() {
        // Given
        Fixture fixture = new Fixture();
        when(fixture.members.getMyInfo(3L)).thenReturn(member(3L, MemberRole.OWNER));
        when(fixture.stores.getStores(3L)).thenReturn(List.of());

        // When
        DashboardResponse result = fixture.service.dashboard(3L, MONTH);

        // Then
        assertEquals(MONTH, result.month());
        assertEquals(DashboardResponse.Totals.ZERO, result.overall());
        assertEquals(List.of(), result.stores());
    }

    private static MemberResponse member(long id, MemberRole role) {
        return new MemberResponse(id, "user" + id, "u" + id + "@test", "User", role, false, false, null);
    }

    private static StoreResponse store(long id, long ownerId, String name, boolean owner) {
        return new StoreResponse(id, ownerId, name, null, null, null, "ABC123", owner, null, null);
    }

    private static InventoryItemResponse item(long storeId, int current, int target, int reorder, int order) {
        return new InventoryItemResponse(1L, storeId, "Item", current, target, reorder, order, false, 0L, null, null, null, null, null, null);
    }

    private static WorkforceRequestResponse request(long storeId, WorkforceRequestStatus status) {
        return new WorkforceRequestResponse(1L, storeId, 4L, WorkforceRequestType.OTHER,
                LocalDate.of(2026, 8, 1), "Details", status, null, null, null);
    }

    private static AnalyticsResponse analytics(long total) {
        return new AnalyticsResponse(FROM, TO, FROM.minusMonths(1), FROM.minusDays(1), total, 0, total,
                List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), null, List.of());
    }

    private static ImprovementReport improvement(long total) {
        return new ImprovementReport(new ImprovementReport.Inputs(FROM, TO),
                new ImprovementReport.Aggregates(total, 0, 0, 0), List.of(), Instant.EPOCH);
    }

    private static final class Fixture {
        private final MemberService members = mock(MemberService.class);
        private final StoreService stores = mock(StoreService.class);
        private final DashboardRepository repository = mock(DashboardRepository.class);
        private final InventoryService inventory = mock(InventoryService.class);
        private final WorkforceService workforce = mock(WorkforceService.class);
        private final AnalyticsService analytics = mock(AnalyticsService.class);
        private final ImprovementService improvements = mock(ImprovementService.class);
        private final DashboardService service = new DashboardService(
                members, stores, repository, inventory, workforce, analytics, improvements, CLOCK);
    }
}
