package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.InventoryCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InventoryCategoryRepository extends JpaRepository<InventoryCategory, Long> {
    List<InventoryCategory> findByStoreStoreIdOrderByCreatedAtAscCategoryIdAsc(Long storeId);
    Optional<InventoryCategory> findByCategoryIdAndStoreStoreId(Long categoryId, Long storeId);
}
