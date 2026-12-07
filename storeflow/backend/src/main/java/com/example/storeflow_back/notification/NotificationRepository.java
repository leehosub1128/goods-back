package com.example.storeflow_back.notification;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

interface NotificationRepository extends JpaRepository<Notification, Long> {

    boolean existsByEventKey(String eventKey);

    List<Notification> findByMemberIdOrderByCreatedAtDescNotificationIdDesc(Long memberId);

    long countByMemberIdAndReadAtIsNull(Long memberId);

    @Modifying
    @Query("update Notification n set n.readAt = :readAt where n.memberId = :memberId and n.readAt is null")
    int markAllRead(@Param("memberId") Long memberId, @Param("readAt") Instant readAt);

    Optional<Notification> findByNotificationIdAndMemberId(Long notificationId, Long memberId);
}
