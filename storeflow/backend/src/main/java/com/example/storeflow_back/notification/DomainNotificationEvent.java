package com.example.storeflow_back.notification;

import java.util.List;

public record DomainNotificationEvent(
        String type,
        String title,
        String body,
        String eventKey,
        Long actorId,
        Long storeId,
        List<Long> recipientIds,
        Long issueId
) {
    public DomainNotificationEvent(String type, String title, String body, String eventKey, Long actorId, Long storeId, List<Long> recipientIds) {
        this(type, title, body, eventKey, actorId, storeId, recipientIds, null);
    }
    public DomainNotificationEvent {
        recipientIds = List.copyOf(recipientIds);
    }
}
