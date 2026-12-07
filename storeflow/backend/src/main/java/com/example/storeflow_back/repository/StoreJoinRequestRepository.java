package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.StoreJoinRequest;
import com.example.storeflow_back.entity.StoreJoinRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Collection;
import java.util.Optional;

public interface StoreJoinRequestRepository extends JpaRepository<StoreJoinRequest, Long> {

    Optional<StoreJoinRequest> findByStoreStoreIdAndMemberMemberId(Long storeId, Long memberId);

    Optional<StoreJoinRequest> findByRequestIdAndStoreStoreId(Long requestId, Long storeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select request from StoreJoinRequest request where request.requestId = :requestId and request.store.storeId = :storeId")
    Optional<StoreJoinRequest> lockByRequestIdAndStoreId(@Param("requestId") Long requestId, @Param("storeId") Long storeId);

    List<StoreJoinRequest> findByStoreStoreIdAndStatusOrderByRequestedAtAsc(Long storeId, StoreJoinRequestStatus status);

    List<StoreJoinRequest> findByMemberMemberIdAndStatusInAndStoreDeletedFalseOrderByUpdatedAtDesc(
            Long memberId, Collection<StoreJoinRequestStatus> statuses);
}
