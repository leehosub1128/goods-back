package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.IssuePreset;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IssuePresetRepository extends JpaRepository<IssuePreset, Long> {
    List<IssuePreset> findByStoreStoreIdOrderByCreatedAtAscPresetIdAsc(Long storeId);
    Optional<IssuePreset> findByPresetIdAndStoreStoreId(Long presetId, Long storeId);
}
