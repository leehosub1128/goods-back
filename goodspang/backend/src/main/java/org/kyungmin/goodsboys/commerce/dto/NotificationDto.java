package org.kyungmin.goodsboys.commerce.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import org.kyungmin.goodsboys.commerce.entity.Notification;

import java.time.LocalDateTime;

public class NotificationDto {

    @Getter
    @Builder
    @AllArgsConstructor
    public static class NotificationResponse {
        private Long notificationId;
        private String message;
        private String linkPath;
        @JsonProperty("isRead")
        private boolean isRead;
        private LocalDateTime createdAt;

        public static NotificationResponse from(Notification notification) {
            return NotificationResponse.builder()
                    .notificationId(notification.getNotificationId())
                    .message(notification.getMessage())
                    .linkPath(notification.getLinkPath())
                    .isRead(notification.isRead())
                    .createdAt(notification.getCreatedAt())
                    .build();
        }
    }
}
