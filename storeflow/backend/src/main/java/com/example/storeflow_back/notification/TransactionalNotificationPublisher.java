package com.example.storeflow_back.notification;

import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
@RequiredArgsConstructor
class TransactionalNotificationPublisher {

    private final NotificationRepository repository;
    private final SimpMessagingTemplate messaging;

    @Transactional
    public boolean publish(NotificationCommand command) {
        if (repository.existsByEventKey(command.eventKey())) {
            return false;
        }
        NotificationResponse response = NotificationResponse.from(
                repository.saveAndFlush(new Notification(command))
        );
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                messaging.convertAndSendToUser(
                        String.valueOf(command.memberId()),
                        "/queue/notifications",
                        response
                );
            }
        });
        return true;
    }
}
