package com.example.storeflow_back.notification;

import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository repository;

    public List<NotificationResponse> list(Long memberId) {
        return repository.findByMemberIdOrderByCreatedAtDescNotificationIdDesc(memberId)
                .stream()
                .map(NotificationResponse::from)
                .toList();
    }

    public long unreadCount(Long memberId) {
        return repository.countByMemberIdAndReadAtIsNull(memberId);
    }

    @Transactional
    public void markAllRead(Long memberId) {
        repository.markAllRead(memberId, Instant.now());
    }

    @Transactional
    public NotificationResponse markRead(Long memberId, Long notificationId) {
        Notification notification = repository.findByNotificationIdAndMemberId(notificationId, memberId)
                .orElseThrow(() -> new EntityNotFoundException("알림을 찾을 수 없습니다."));
        notification.markRead();
        return NotificationResponse.from(notification);
    }
}
