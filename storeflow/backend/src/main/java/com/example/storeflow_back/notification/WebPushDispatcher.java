package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.PushSubscription;
import com.example.storeflow_back.repository.PushSubscriptionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.user.SimpUser;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
@RequiredArgsConstructor
class WebPushDispatcher {
    private static final Logger log = LoggerFactory.getLogger(WebPushDispatcher.class);
    private static final String NOTIFICATIONS_DESTINATION = "/user/queue/notifications";

    private final SimpUserRegistry userRegistry;
    private final PushSubscriptionRepository subscriptions;
    private final WebPushSender sender;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional
    public void dispatchIfDisconnected(Long memberId, String title, String body, String type) {
        dispatchIfDisconnected(memberId, title, body, type, null, null);
    }

    @Transactional
    public void dispatchIfDisconnected(Long memberId, String title, String body, String type, Long storeId, Long issueId) {
        if (isSubscribedToLiveNotifications(memberId)) {
            return;
        }
        List<PushSubscription> memberSubscriptions = subscriptions.findByMemberMemberId(memberId);
        if (memberSubscriptions.isEmpty()) {
            return;
        }
        String payload = writePayload(title, body, type, storeId, issueId);
        memberSubscriptions.forEach(subscription -> send(subscription, payload));
    }

    private boolean isSubscribedToLiveNotifications(Long memberId) {
        SimpUser user = userRegistry.getUser(String.valueOf(memberId));
        return user != null && user.getSessions().stream()
                .flatMap(session -> session.getSubscriptions().stream())
                .anyMatch(subscription -> NOTIFICATIONS_DESTINATION.equals(subscription.getDestination()));
    }

    private void send(PushSubscription subscription, String payload) {
        try {
            int status = sender.send(
                    subscription.getEndpoint(), subscription.getP256dhKey(), subscription.getAuthKey(), payload);
            if (status == 404 || status == 410) {
                subscriptions.deleteByEndpointAndMemberMemberId(
                        subscription.getEndpoint(), subscription.getMember().getMemberId());
            }
        } catch (WebPushSendException e) {
            log.warn("웹 푸시 발송 실패: subscriptionId={}", subscription.getSubscriptionId(), e);
        }
    }

    private String writePayload(String title, String body, String type, Long storeId, Long issueId) {
        try {
            return objectMapper.writeValueAsString(new WebPushPayload(title, body, type, storeId, issueId));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }
}
