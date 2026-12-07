package com.example.storeflow_back.notification;

public record NotificationCommand(
        Long memberId,
        String type,
        String title,
        String body,
        String eventKey,
        Long storeId,
        Long issueId
) {
    public NotificationCommand(Long memberId, String type, String title, String body, String eventKey) {
        this(memberId, type, title, body, eventKey, null, null);
    }
}
