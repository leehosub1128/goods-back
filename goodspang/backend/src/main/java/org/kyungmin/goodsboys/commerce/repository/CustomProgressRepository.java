package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.CustomProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CustomProgressRepository extends JpaRepository<CustomProgress, Long> {

    List<CustomProgress> findByCustomProductCustomProductIdOrderByChangedAtDesc(Long customProductId);
}
