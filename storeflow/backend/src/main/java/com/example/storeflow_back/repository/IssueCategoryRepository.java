package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.IssueCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IssueCategoryRepository extends JpaRepository<IssueCategory, Long> {
    List<IssueCategory> findByStoreStoreIdOrderByCreatedAtAscCategoryIdAsc(Long storeId);
    Optional<IssueCategory> findByCategoryIdAndStoreStoreId(Long categoryId, Long storeId);
}
