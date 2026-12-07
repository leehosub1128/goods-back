package com.example.storeflow_back.notification;

import com.example.storeflow_back.repository.NotificationPreferenceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
class DomainNotificationEventAdapter {

    private static final String STORE_UPDATES_DESTINATION = "/queue/store-updates";

    private final TransactionalNotificationPublisher publisher;
    private final NotificationPreferenceRepository preferences;
    private final WebPushDispatcher webPush;
    private final com.example.storeflow_back.service.StoreService stores;
    private final SimpMessagingTemplate messaging;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handle(DomainNotificationEvent event) {
        event.recipientIds().stream().distinct()
                .filter(memberId -> canAccess(event.storeId(), memberId))
                .forEach(memberId -> {
                    messaging.convertAndSendToUser(
                            String.valueOf(memberId), STORE_UPDATES_DESTINATION,
                            new StoreRealtimeUpdate(event.type(), event.storeId())
                    );
                    if (memberId.equals(event.actorId()) || !isEnabled(event.storeId(), memberId, event.type())) return;
                    boolean created = publisher.publish(new NotificationCommand(
                            memberId,
                            event.type(),
                            event.title(),
                            event.body(),
                            event.eventKey() + ":" + memberId,
                            event.storeId(), event.issueId()
                    ));
                    if (created) {
                        webPush.dispatchIfDisconnected(memberId, event.title(), event.body(), event.type(), event.storeId(), event.issueId());
                    }
                });
    }

    private boolean canAccess(Long storeId, Long memberId) {
        if (storeId == null) return true;
        try {
            stores.findAccessibleStore(memberId, storeId);
            return true;
        } catch (jakarta.persistence.EntityNotFoundException | org.springframework.security.access.AccessDeniedException denied) {
            return false;
        }
    }

    private boolean isEnabled(Long storeId, Long memberId, String type) {
        if (storeId == null) return true;
        return preferences.findByStoreStoreIdAndMemberMemberIdAndType(storeId, memberId, type)
                .map(com.example.storeflow_back.entity.NotificationPreference::isEnabled)
                .orElseGet(() -> NotificationPreferenceService.defaultEnabled(type));
    }
}
