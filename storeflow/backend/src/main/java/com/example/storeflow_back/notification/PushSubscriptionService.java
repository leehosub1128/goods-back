package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.PushSubscription;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.PushSubscriptionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PushSubscriptionService {

    private final PushSubscriptionRepository repository;
    private final MemberRepository members;
    @Value("${webpush.vapid.public-key}")
    private String vapidPublicKey;

    public VapidPublicKeyResponse vapidPublicKey() {
        return new VapidPublicKeyResponse(vapidPublicKey);
    }

    @Transactional
    public void register(Long memberId, PushSubscriptionRequest request) {
        Member member = members.getReferenceById(memberId);
        PushSubscription subscription = repository.findByEndpoint(request.endpoint())
                .map(existing -> {
                    existing.reassign(member, request.p256dhKey(), request.authKey(), request.userAgent());
                    return existing;
                })
                .orElseGet(() -> PushSubscription.builder()
                        .member(member)
                        .endpoint(request.endpoint())
                        .p256dhKey(request.p256dhKey())
                        .authKey(request.authKey())
                        .userAgent(request.userAgent())
                        .build());
        repository.save(subscription);
    }

    @Transactional
    public void unregister(Long memberId, String endpoint) {
        repository.deleteByEndpointAndMemberMemberId(endpoint, memberId);
    }
}
