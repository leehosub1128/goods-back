package com.example.storeflow_back.analytics;

import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.service.StoreService;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AnalyticsServiceTests {
    @Test
    void inclusiveSeoulDatesProduceExactDeterministicAnalyticsAndPreviousPeriod() {
        AnalyticsRepository repository = mock(AnalyticsRepository.class);
        StoreService stores = mock(StoreService.class);
        AnalyticsService service = new AnalyticsService(repository, stores);
        LocalDateTime start = LocalDateTime.of(2026, 7, 1, 0, 0);
        LocalDateTime end = LocalDateTime.of(2026, 7, 3, 0, 0);
        when(repository.findIssues(10L, start, end)).thenReturn(List.of(
                row(1, IssueType.FAILURE, IssueStatus.OPEN, "Kitchen", 7L, "Oven", start),
                row(2, IssueType.FAILURE, IssueStatus.RESOLVED, "Kitchen", 7L, "Oven", start.plusHours(1)),
                row(3, IssueType.FAILURE, IssueStatus.OPEN, "Kitchen", 7L, "Oven", start.plusHours(3)),
                row(4, IssueType.DAMAGE, IssueStatus.CLOSED, "Hall", null, null, start.plusDays(1).plusHours(23))
        ));
        when(repository.findIssues(10L, start.minusDays(2), start)).thenReturn(List.of(
                row(5, IssueType.DAMAGE, IssueStatus.OPEN, "Hall", null, null, start.minusHours(1))
        ));

        AnalyticsResponse result = service.getIssueAnalytics(
                2L, 10L, LocalDate.of(2026, 7, 1), LocalDate.of(2026, 7, 2));

        assertEquals(4, result.totalCount());
        assertEquals(1, result.previousTotalCount());
        assertEquals(2, result.statusCounts().stream()
                .filter(value -> value.status() == IssueStatus.OPEN).findFirst().orElseThrow().count());
        assertEquals(0.75, result.typeRatios().stream()
                .filter(value -> value.type() == IssueType.FAILURE).findFirst().orElseThrow().ratio());
        assertEquals(List.of(3L, 1L), result.daily().stream().map(AnalyticsResponse.DateCount::count).toList());
        assertEquals(0, result.topFourHourWindow().startHour());
        assertEquals(3, result.topFourHourWindow().count());
        assertEquals(2, result.repeats().size());
        verify(stores).findAccessibleStore(2L, 10L);
    }

    @Test
    void emptyRangeReturnsZeroAndInvalidRangesFailBeforeQuerying() {
        AnalyticsRepository repository = mock(AnalyticsRepository.class);
        StoreService stores = mock(StoreService.class);
        AnalyticsService service = new AnalyticsService(repository, stores);
        when(repository.findIssues(anyLong(), any(), any())).thenReturn(List.of());

        AnalyticsResponse empty = service.getIssueAnalytics(
                2L, 10L, LocalDate.of(2026, 7, 1), LocalDate.of(2026, 7, 1));

        assertEquals(0, empty.totalCount());
        assertTrue(empty.daily().isEmpty());
        assertNull(empty.topFourHourWindow());
        assertThrows(IllegalArgumentException.class, () -> service.getIssueAnalytics(
                2L, 10L, LocalDate.of(2026, 7, 2), LocalDate.of(2026, 7, 1)));
        assertThrows(IllegalArgumentException.class, () -> service.getIssueAnalytics(
                2L, 10L, LocalDate.of(2025, 7, 1), LocalDate.of(2026, 7, 1)));
    }

    private AnalyticsRepository.IssueRow row(long id, IssueType type, IssueStatus status, String location,
                                             Long itemId, String itemName, LocalDateTime createdAt) {
        return new AnalyticsRepository.IssueRow(id, 10L, "Main", type, status, location,
                itemId, itemName, createdAt);
    }
}
