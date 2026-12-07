package com.example.storeflow_back.notification;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record NotificationPreferenceRequest(
        @NotNull Boolean enabled,
        @Min(1) @Max(100) Integer thresholdPercent
) {
}
