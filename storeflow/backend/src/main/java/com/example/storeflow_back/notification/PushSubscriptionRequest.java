package com.example.storeflow_back.notification;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PushSubscriptionRequest(
        @NotBlank @Size(max = 500) String endpoint,
        @NotBlank @Size(max = 120) String p256dhKey,
        @NotBlank @Size(max = 60) String authKey,
        @Size(max = 255) String userAgent
) {
}
