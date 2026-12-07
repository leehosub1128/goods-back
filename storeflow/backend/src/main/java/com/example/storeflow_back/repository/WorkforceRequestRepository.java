package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.WorkforceRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WorkforceRequestRepository extends JpaRepository<WorkforceRequest, Long> {

    List<WorkforceRequest> findByStoreStoreIdOrderByCreatedAtDesc(Long storeId);

    List<WorkforceRequest> findByStoreStoreIdAndMemberMemberIdOrderByCreatedAtDesc(Long storeId, Long memberId);

    Optional<WorkforceRequest> findByRequestIdAndStoreStoreId(Long requestId, Long storeId);
}
