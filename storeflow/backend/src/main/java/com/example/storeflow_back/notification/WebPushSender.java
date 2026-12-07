package com.example.storeflow_back.notification;

import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Subscription;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.GeneralSecurityException;
import java.security.Security;
import java.util.concurrent.TimeUnit;

@Component
class WebPushSender {

    static {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
    }

    private final PushService pushService;

    WebPushSender(
            @Value("${webpush.vapid.public-key}") String vapidPublicKey,
            @Value("${webpush.vapid.private-key}") String vapidPrivateKey,
            @Value("${webpush.vapid.subject}") String vapidSubject
    ) throws GeneralSecurityException {
        this.pushService = new PushService(vapidPublicKey, vapidPrivateKey, vapidSubject);
    }

    int send(String endpoint, String p256dhKey, String authKey, String payload) {
        java.util.concurrent.Future<HttpResponse> pending = null;
        try {
            Subscription subscription = new Subscription(endpoint, new Subscription.Keys(p256dhKey, authKey));
            Notification notification = new Notification(subscription, payload);
            // sendAsync encrypts with AES128GCM (RFC 8291); send() would use the legacy AESGCM draft-04 encoding.
            pending = pushService.sendAsync(notification);
            HttpResponse response = pending.get(10, TimeUnit.SECONDS);
            return response.getStatusLine().getStatusCode();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new WebPushSendException(e);
        } catch (Exception e) {
            throw new WebPushSendException(e);
        } finally {
            if (pending != null && !pending.isDone()) pending.cancel(true);
        }
    }
}
