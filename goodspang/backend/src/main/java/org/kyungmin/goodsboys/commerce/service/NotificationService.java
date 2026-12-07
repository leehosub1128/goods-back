package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.commerce.dto.NotificationDto;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.Notification;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.NotificationRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final MemberRepository memberRepository;

    // ponytail: 알림 저장 실패가 호출부(메일 발송/승인/반려/진행 기록)의 본 흐름을 깨면 안 되므로
    // 이 메서드 자체가 전체를 감싸 log.warn으로만 처리한다 — 훅 호출부에서 그대로 호출하면 된다.
    @Transactional
    public void record(Long memberId, String message, String linkPath) {
        try {
            Member member = memberRepository.findById(memberId)
                    .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

            notificationRepository.save(Notification.builder()
                    .member(member)
                    .message(message)
                    .linkPath(linkPath)
                    .build());
        } catch (RuntimeException e) {
            log.warn("Notification record failed. memberId={}, message={}", memberId, message, e);
        }
    }

    public List<NotificationDto.NotificationResponse> getMyNotifications(Long memberId, int page) {
        return notificationRepository.findByMemberMemberId(memberId,
                        PageRequest.of(Math.max(0, page), 20,
                                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("notificationId"))))
                .stream()
                .map(NotificationDto.NotificationResponse::from)
                .toList();
    }

    public long getUnreadCount(Long memberId) {
        return notificationRepository.countByMemberMemberIdAndIsReadFalse(memberId);
    }

    @Transactional
    public void markRead(Long memberId, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));

        if (!notification.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.ACCESS_DENIED);
        }

        notification.markRead();
    }

    @Transactional
    public void markAllRead(Long memberId) {
        notificationRepository.markAllAsReadByMemberId(memberId);
    }
}
