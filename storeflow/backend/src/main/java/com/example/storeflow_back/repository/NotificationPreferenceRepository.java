package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.NotificationPreference;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NotificationPreferenceRepository extends JpaRepository<NotificationPreference, Long> {

    List<NotificationPreference> findByStoreStoreIdAndMemberMemberId(Long storeId, Long memberId);

    List<NotificationPreference> findByStoreStoreIdAndType(Long storeId, String type);

    Optional<NotificationPreference> findByStoreStoreIdAndMemberMemberIdAndType(Long storeId, Long memberId, String type);
}
