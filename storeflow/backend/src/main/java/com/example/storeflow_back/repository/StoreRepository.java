package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.Store;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StoreRepository extends JpaRepository<Store, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select s from Store s where s.storeId = :storeId and s.deleted = false")
    Optional<Store> lockById(Long storeId);

    List<Store> findByOwnerMemberIdAndDeletedFalseOrderByCreatedAtDesc(Long ownerId);

    Optional<Store> findByStoreIdAndOwnerMemberIdAndDeletedFalse(Long storeId, Long ownerId);

    Optional<Store> findByStoreIdAndDeletedFalse(Long storeId);

    Optional<Store> findByJoinCodeAndDeletedFalse(String joinCode);

    boolean existsByJoinCode(String joinCode);
}
