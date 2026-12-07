package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.InventoryReceipt;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface InventoryReceiptRepository extends JpaRepository<InventoryReceipt, Long> {
    Optional<InventoryReceipt> findByStoreIdAndRequestId(Long storeId, String requestId);
}
