package com.example.storeflow_back.notification;

import java.time.Instant;

public record NotificationResponse(
        Long notificationId,
        String type,
        String title,
        String body,
        boolean read,
        Instant createdAt,
        Instant readAt,
        Long storeId,
        Long issueId
) {

    static NotificationResponse from(Notification notification) {
        return new NotificationResponse(
                notification.getNotificationId(),
                notification.getType(),
                notification.getTitle(),
                notification.getBody(),
                notification.getReadAt() != null,
                notification.getCreatedAt(),
                notification.getReadAt(),
                notification.getStoreId(),
                notification.getIssueId()
        );
    }
}
