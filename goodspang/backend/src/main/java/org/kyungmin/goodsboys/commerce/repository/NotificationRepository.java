package org.kyungmin.goodsboys.commerce.repository;

import java.util.List;

import org.kyungmin.goodsboys.commerce.entity.Notification;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findTop20ByMemberMemberIdOrderByCreatedAtDesc(Long memberId);

    List<Notification> findByMemberMemberId(Long memberId, Pageable pageable);

    List<Notification> findByMemberMemberIdOrderByCreatedAtDesc(Long memberId);

    long countByMemberMemberIdAndIsReadFalse(Long memberId);

    @Modifying
    @Query("update Notification n set n.isRead = true where n.member.memberId = :memberId and n.isRead = false")
    int markAllAsReadByMemberId(@Param("memberId") Long memberId);
}
