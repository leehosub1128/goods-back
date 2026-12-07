package com.example.storeflow_back.notification;

public record NotificationPreferenceResponse(String type, boolean enabled, Integer thresholdPercent) {
}
