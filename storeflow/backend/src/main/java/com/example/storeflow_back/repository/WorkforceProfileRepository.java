package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.WorkforceProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WorkforceProfileRepository extends JpaRepository<WorkforceProfile, Long> {

    Optional<WorkforceProfile> findByStoreStoreIdAndMemberMemberId(Long storeId, Long memberId);

    List<WorkforceProfile> findByStoreStoreId(Long storeId);
}
