package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.InventoryItem;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InventoryItemRepository extends JpaRepository<InventoryItem, Long> {

    @EntityGraph(attributePaths = "category")
    List<InventoryItem> findByStoreStoreIdOrderByNameAsc(Long storeId);

    Optional<InventoryItem> findByInventoryItemIdAndStoreStoreId(Long inventoryItemId, Long storeId);
}
