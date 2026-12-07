package com.example.storeflow_back.analytics;

import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.IssueType;

import java.time.LocalDate;
import java.util.List;

public record AnalyticsResponse(
        LocalDate from,
        LocalDate to,
        LocalDate previousFrom,
        LocalDate previousTo,
        long totalCount,
        long previousTotalCount,
        long totalChange,
        List<StatusCount> statusCounts,
        List<TypeRatio> typeRatios,
        List<HourCount> hourly,
        List<DateCount> daily,
        List<ItemCount> items,
        List<StoreCount> stores,
        FourHourWindow topFourHourWindow,
        List<RepeatGroup> repeats
) {
    public record StatusCount(IssueStatus status, long count) {
    }

    public record TypeRatio(IssueType type, long count, double ratio) {
    }

    public record HourCount(int hour, long count) {
    }

    public record DateCount(LocalDate date, long count) {
    }

    public record ItemCount(Long inventoryItemId, String name, long count) {
    }

    public record StoreCount(Long storeId, String name, long count) {
    }

    public record FourHourWindow(int startHour, int endHour, long count) {
    }

    public record RepeatGroup(IssueType type, String dimension, String key, long count) {
    }
}
