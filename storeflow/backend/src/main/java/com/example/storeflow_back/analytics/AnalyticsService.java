package com.example.storeflow_back.analytics;

import com.example.storeflow_back.analytics.AnalyticsRepository.IssueRow;
import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.service.StoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsService {
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private final AnalyticsRepository repository;
    private final StoreService stores;

    public AnalyticsResponse getIssueAnalytics(Long memberId, Long storeId, LocalDate from, LocalDate to) {
        validateRange(from, to);
        stores.findAccessibleStore(memberId, storeId);
        long days = ChronoUnit.DAYS.between(from, to) + 1;
        LocalDate previousFrom = from.minusDays(days);
        LocalDateTime start = from.atStartOfDay(SEOUL).toLocalDateTime();
        LocalDateTime end = to.plusDays(1).atStartOfDay(SEOUL).toLocalDateTime();
        List<IssueRow> current = repository.findIssues(storeId, start, end);
        long previousTotal = repository.findIssues(storeId, previousFrom.atStartOfDay(SEOUL).toLocalDateTime(), start).size();
        return summarize(from, to, previousFrom, from.minusDays(1), current, previousTotal);
    }

    private AnalyticsResponse summarize(LocalDate from, LocalDate to, LocalDate previousFrom, LocalDate previousTo,
                                        List<IssueRow> rows, long previousTotal) {
        long total = rows.size();
        Map<IssueStatus, Long> statuses = counts(rows, IssueRow::status);
        Map<IssueType, Long> types = counts(rows, IssueRow::type);
        Map<Integer, Long> hours = counts(rows, row -> row.createdAt().getHour());
        Map<LocalDate, Long> days = counts(rows, row -> row.createdAt().toLocalDate());
        Map<ItemKey, Long> items = counts(rows.stream().filter(row -> row.inventoryItemId() != null).toList(),
                row -> new ItemKey(row.inventoryItemId(), row.inventoryItemName()));
        Map<StoreKey, Long> storeCounts = counts(rows, row -> new StoreKey(row.storeId(), row.storeName()));

        return new AnalyticsResponse(from, to, previousFrom, previousTo, total, previousTotal, total - previousTotal,
                Arrays.stream(IssueStatus.values()).map(status ->
                        new AnalyticsResponse.StatusCount(status, statuses.getOrDefault(status, 0L))).toList(),
                Arrays.stream(IssueType.values()).map(type -> {
                    long count = types.getOrDefault(type, 0L);
                    return new AnalyticsResponse.TypeRatio(type, count, total == 0 ? 0 : (double) count / total);
                }).toList(),
                hours.entrySet().stream().sorted(Map.Entry.comparingByKey())
                        .map(entry -> new AnalyticsResponse.HourCount(entry.getKey(), entry.getValue())).toList(),
                days.entrySet().stream().sorted(Map.Entry.comparingByKey())
                        .map(entry -> new AnalyticsResponse.DateCount(entry.getKey(), entry.getValue())).toList(),
                items.entrySet().stream().sorted(Map.Entry.comparingByKey())
                        .map(entry -> new AnalyticsResponse.ItemCount(entry.getKey().id(), entry.getKey().name(),
                                entry.getValue())).toList(),
                storeCounts.entrySet().stream().sorted(Map.Entry.comparingByKey())
                        .map(entry -> new AnalyticsResponse.StoreCount(entry.getKey().id(), entry.getKey().name(),
                                entry.getValue())).toList(),
                topWindow(hours), repeats(rows));
    }

    private AnalyticsResponse.FourHourWindow topWindow(Map<Integer, Long> hours) {
        if (hours.isEmpty()) return null;
        int bestStart = 0;
        long bestCount = -1;
        for (int start = 0; start <= 20; start++) {
            long count = 0;
            for (int hour = start; hour < start + 4; hour++) count += hours.getOrDefault(hour, 0L);
            if (count > bestCount) {
                bestStart = start;
                bestCount = count;
            }
        }
        return new AnalyticsResponse.FourHourWindow(bestStart, bestStart + 3, bestCount);
    }

    private List<AnalyticsResponse.RepeatGroup> repeats(List<IssueRow> rows) {
        Map<RepeatKey, Long> groups = new HashMap<>();
        for (IssueRow row : rows) {
            if (row.location() != null && !row.location().isBlank()) {
                groups.merge(new RepeatKey(row.type(), "LOCATION", row.location()), 1L, Long::sum);
            }
            if (row.inventoryItemId() != null) {
                groups.merge(new RepeatKey(row.type(), "INVENTORY_ITEM", row.inventoryItemId().toString()), 1L, Long::sum);
            }
        }
        return groups.entrySet().stream().filter(entry -> entry.getValue() >= 3)
                .sorted(Comparator.<Map.Entry<RepeatKey, Long>>comparingLong(Map.Entry::getValue).reversed()
                        .thenComparing(entry -> entry.getKey().type())
                        .thenComparing(entry -> entry.getKey().dimension())
                        .thenComparing(entry -> entry.getKey().key()))
                .map(entry -> new AnalyticsResponse.RepeatGroup(entry.getKey().type(), entry.getKey().dimension(),
                        entry.getKey().key(), entry.getValue())).toList();
    }

    private <K> Map<K, Long> counts(List<IssueRow> rows, Function<IssueRow, K> key) {
        return rows.stream().collect(Collectors.groupingBy(key, Collectors.counting()));
    }

    private void validateRange(LocalDate from, LocalDate to) {
        if (from == null || to == null || from.isAfter(to) || !to.isBefore(from.plusYears(1))) {
            throw new IllegalArgumentException("Analytics range must be valid and no longer than one year.");
        }
    }

    private record ItemKey(Long id, String name) implements Comparable<ItemKey> {
        @Override
        public int compareTo(ItemKey other) {
            return id.compareTo(other.id);
        }
    }

    private record StoreKey(Long id, String name) implements Comparable<StoreKey> {
        @Override
        public int compareTo(StoreKey other) {
            return id.compareTo(other.id);
        }
    }

    private record RepeatKey(IssueType type, String dimension, String key) {
    }
}
