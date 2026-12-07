package com.example.storeflow_back.improvement;

import com.example.storeflow_back.analytics.AnalyticsResponse;
import com.example.storeflow_back.analytics.AnalyticsService;
import com.example.storeflow_back.entity.InventoryItem;
import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.WorkforceRequest;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.repository.InventoryItemRepository;
import com.example.storeflow_back.repository.WorkforceRequestRepository;
import com.example.storeflow_back.service.StoreService;
import org.springframework.security.access.AccessDeniedException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ImprovementServiceTests {
    private static final LocalDate FROM = LocalDate.of(2026, 7, 1);
    private static final LocalDate TO = LocalDate.of(2026, 7, 31);
    private static final Clock CLOCK = Clock.fixed(
            Instant.parse("2026-08-01T00:00:00Z"), ZoneId.of("Asia/Seoul"));

    @Test
    void fixedSignalsProduceFixedRecommendationCodesAndKoreanCopy() {
        // Given
        AnalyticsService analytics = mock(AnalyticsService.class);
        InventoryItemRepository inventory = mock(InventoryItemRepository.class);
        WorkforceRequestRepository requests = mock(WorkforceRequestRepository.class);
        when(analytics.getIssueAnalytics(1L, 10L, FROM, TO)).thenReturn(analytics(6, 2,
                List.of(new AnalyticsResponse.RepeatGroup(
                        IssueType.FAILURE, "LOCATION", "주방", 3)),
                new AnalyticsResponse.FourHourWindow(10, 13, 4),
                4, 1));
        when(analytics.getIssueAnalytics(1L, 10L,
                LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 30)))
                .thenReturn(analytics(2, 0, List.of(), null, 1, 1));
        when(inventory.findByStoreStoreIdOrderByNameAsc(10L)).thenReturn(List.of(
                InventoryItem.builder().name("원두").currentQuantity(2)
                        .targetQuantity(10).reorderPoint(3).build()));
        WorkforceRequest pending = mock(WorkforceRequest.class);
        when(pending.getStatus()).thenReturn(WorkforceRequestStatus.PENDING);
        when(requests.findByStoreStoreIdOrderByCreatedAtDesc(10L)).thenReturn(List.of(pending));
        ImprovementService service = new ImprovementService(
                analytics, inventory, requests, mock(ImprovementRepository.class),
                mock(StoreService.class), CLOCK);

        // When
        ImprovementReport result = service.recommendations(1L, 10L, FROM, TO);

        // Then
        assertEquals(List.of(
                        "REPEAT_ISSUE",
                        "RISING_ISSUE_TYPE",
                        "CONCENTRATED_TIME",
                        "LOW_STOCK",
                        "PENDING_REQUEST"),
                result.recommendations().stream().map(ImprovementReport.Recommendation::code).toList());
        assertEquals(List.of(
                        "반복 이슈 점검",
                        "증가 이슈 유형 점검",
                        "집중 시간대 점검",
                        "재고 보충 점검",
                        "대기 요청 처리"),
                result.recommendations().stream().map(ImprovementReport.Recommendation::title).toList());
        assertEquals(Instant.parse("2026-08-01T00:00:00Z"), result.generatedAt());
    }

    @Test
    void emptySignalsReturnDocumentedDataInsufficientResult() {
        // Given
        AnalyticsService analytics = mock(AnalyticsService.class);
        when(analytics.getIssueAnalytics(1L, 10L, FROM, TO))
                .thenReturn(analytics(0, 0, List.of(), null, 0, 0));
        when(analytics.getIssueAnalytics(1L, 10L,
                LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 30)))
                .thenReturn(analytics(0, 0, List.of(), null, 0, 0));
        InventoryItemRepository inventory = mock(InventoryItemRepository.class);
        WorkforceRequestRepository requests = mock(WorkforceRequestRepository.class);
        when(inventory.findByStoreStoreIdOrderByNameAsc(10L)).thenReturn(List.of());
        when(requests.findByStoreStoreIdOrderByCreatedAtDesc(10L)).thenReturn(List.of());
        ImprovementService service = new ImprovementService(
                analytics, inventory, requests, mock(ImprovementRepository.class),
                mock(StoreService.class), CLOCK);

        // When
        ImprovementReport result = service.recommendations(1L, 10L, FROM, TO);

        // Then
        assertEquals("DATA_INSUFFICIENT", result.recommendations().getFirst().code());
        assertEquals("데이터 부족", result.recommendations().getFirst().title());
        assertEquals("선택한 기간에 분석할 데이터가 부족합니다.",
                result.recommendations().getFirst().description());
    }

    @Test
    void csvHasUtf8BomAndExactMachineReadableSections() {
        // Given
        AnalyticsService analytics = mock(AnalyticsService.class);
        when(analytics.getIssueAnalytics(1L, 10L, FROM, TO))
                .thenReturn(analytics(0, 0, List.of(), null, 0, 0));
        when(analytics.getIssueAnalytics(1L, 10L,
                LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 30)))
                .thenReturn(analytics(0, 0, List.of(), null, 0, 0));
        InventoryItemRepository inventory = mock(InventoryItemRepository.class);
        WorkforceRequestRepository requests = mock(WorkforceRequestRepository.class);
        when(inventory.findByStoreStoreIdOrderByNameAsc(10L)).thenReturn(List.of());
        when(requests.findByStoreStoreIdOrderByCreatedAtDesc(10L)).thenReturn(List.of());
        ImprovementService service = new ImprovementService(
                analytics, inventory, requests, mock(ImprovementRepository.class),
                mock(StoreService.class), CLOCK);

        // When
        byte[] csv = service.csv(1L, 10L, FROM, TO);

        // Then
        assertTrue(csv.length > 3);
        assertEquals((byte) 0xEF, csv[0]);
        assertEquals((byte) 0xBB, csv[1]);
        assertEquals((byte) 0xBF, csv[2]);
        String text = new String(csv, 3, csv.length - 3, java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(text.startsWith("section,key,value,code,title,description\r\n"));
        assertTrue(text.contains("input,from,2026-07-01,,,\r\n"));
        assertTrue(text.contains("aggregate,totalIssues,0,,,\r\n"));
        assertTrue(text.contains("recommendation,,,DATA_INSUFFICIENT,데이터 부족,선택한 기간에 분석할 데이터가 부족합니다.\r\n"));
        assertTrue(text.contains("metadata,generatedAt,2026-08-01T00:00:00Z,,,\r\n"));
    }

    @Test
    void ownerCreatesAndAssignsChecklistAndAssigneeCompletesWithAudit() {
        // Given
        AnalyticsService analytics = mock(AnalyticsService.class);
        ImprovementRepository repository = mock(ImprovementRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member owner = mock(Member.class);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(store.getOwner()).thenReturn(owner);
        when(owner.getMemberId()).thenReturn(1L);
        ImprovementService service = new ImprovementService(
                analytics, mock(InventoryItemRepository.class),
                mock(WorkforceRequestRepository.class), repository, stores, CLOCK);
        ImprovementChecklist.Template template = new ImprovementChecklist.Template(
                20L, "주방 개선", 1L, Instant.parse("2026-08-01T00:00:00Z"),
                List.of(new ImprovementChecklist.TemplateTask(21L, "오븐 점검", 1)));
        ImprovementChecklist.Assignment assignment = new ImprovementChecklist.Assignment(
                30L, 20L, "주방 개선", 2L, 1L,
                Instant.parse("2026-08-01T00:00:00Z"), ImprovementChecklist.Repeat.DAILY,
                List.of(new ImprovementChecklist.AssignedTask(
                        21L, "오븐 점검", 1, null, null)), List.of());
        ImprovementChecklist.Assignment completed = new ImprovementChecklist.Assignment(
                30L, 20L, "주방 개선", 2L, 1L,
                Instant.parse("2026-08-01T00:00:00Z"), ImprovementChecklist.Repeat.DAILY,
                List.of(new ImprovementChecklist.AssignedTask(
                        21L, "오븐 점검", 1, 2L,
                        Instant.parse("2026-08-01T00:05:00Z"))), List.of());
        when(repository.createTemplate(10L, 1L, "주방 개선", List.of("오븐 점검"), CLOCK))
                .thenReturn(template);
        when(repository.assign(10L, 20L, 2L, 1L, ImprovementChecklist.Repeat.DAILY, CLOCK)).thenReturn(assignment);
        when(repository.taskAccess(10L, 30L, 21L))
                .thenReturn(new ImprovementRepository.TaskAccess(2L, 1L));
        when(repository.complete(10L, 30L, 21L, 2L, CLOCK)).thenReturn(completed);

        // When
        ImprovementChecklist.Template created = service.createTemplate(
                1L, 10L, new ImprovementChecklist.CreateTemplateRequest(
                        " 주방 개선 ", List.of(" 오븐 점검 ")));
        ImprovementChecklist.Assignment assigned = service.assign(
                1L, 10L, 20L, new ImprovementChecklist.AssignRequest(2L, ImprovementChecklist.Repeat.DAILY));
        ImprovementChecklist.Assignment done = service.complete(2L, 10L, 30L, 21L);

        // Then
        assertEquals(template, created);
        assertEquals(assignment, assigned);
        assertEquals(completed, done);
        verify(stores, org.mockito.Mockito.times(2)).findAccessibleStore(1L, 10L);
        verify(repository).createTemplate(10L, 1L, "주방 개선", List.of("오븐 점검"), CLOCK);
        verify(repository).assign(10L, 20L, 2L, 1L, ImprovementChecklist.Repeat.DAILY, CLOCK);
        verify(repository).complete(10L, 30L, 21L, 2L, CLOCK);
    }

    @Test
    void ownerListsEveryChecklistAssignmentAndStaffOnlyTheirOwn() {
        // Given
        ImprovementRepository repository = mock(ImprovementRepository.class);
        StoreService stores = mock(StoreService.class);
        Member owner = mock(Member.class);
        when(owner.getMemberId()).thenReturn(1L);
        Store store = mock(Store.class);
        when(store.getOwner()).thenReturn(owner);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        ImprovementService service = new ImprovementService(
                mock(AnalyticsService.class), mock(InventoryItemRepository.class),
                mock(WorkforceRequestRepository.class), repository, stores, CLOCK);

        // When
        service.assignments(1L, 10L);
        service.assignments(2L, 10L);

        // Then
        verify(repository).findAssignments(10L, null, CLOCK);
        verify(repository).findAssignments(10L, 2L, CLOCK);
    }

    @Test
    void nonAssigneeCannotCompleteChecklistTask() {
        // Given
        ImprovementRepository repository = mock(ImprovementRepository.class);
        ImprovementService service = new ImprovementService(
                mock(AnalyticsService.class), mock(InventoryItemRepository.class),
                mock(WorkforceRequestRepository.class), repository,
                mock(StoreService.class), CLOCK);
        when(repository.taskAccess(10L, 30L, 21L))
                .thenReturn(new ImprovementRepository.TaskAccess(2L, 1L));

        // When / Then
        org.junit.jupiter.api.Assertions.assertThrows(AccessDeniedException.class,
                () -> service.complete(3L, 10L, 30L, 21L));
    }

    private AnalyticsResponse analytics(
            long total,
            long previous,
            List<AnalyticsResponse.RepeatGroup> repeats,
            AnalyticsResponse.FourHourWindow window,
            long failure,
            long damage
    ) {
        List<AnalyticsResponse.TypeRatio> types = Arrays.stream(IssueType.values())
                .map(type -> new AnalyticsResponse.TypeRatio(type,
                        type == IssueType.FAILURE ? failure : type == IssueType.DAMAGE ? damage : 0,
                        0))
                .toList();
        return new AnalyticsResponse(FROM, TO,
                LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 30),
                total, previous, total - previous,
                Arrays.stream(IssueStatus.values())
                        .map(status -> new AnalyticsResponse.StatusCount(status, 0)).toList(),
                types, List.of(), List.of(), List.of(), List.of(), window, repeats);
    }
}
