package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.PushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

    List<PushSubscription> findByMemberMemberId(Long memberId);

    Optional<PushSubscription> findByEndpoint(String endpoint);

    void deleteByEndpointAndMemberMemberId(String endpoint, Long memberId);
}
