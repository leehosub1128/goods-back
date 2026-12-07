package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.InventoryAdjustment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InventoryAdjustmentRepository extends JpaRepository<InventoryAdjustment, Long> {

    List<InventoryAdjustment> findByInventoryItemInventoryItemIdOrderByCreatedAtDesc(Long inventoryItemId);
}
