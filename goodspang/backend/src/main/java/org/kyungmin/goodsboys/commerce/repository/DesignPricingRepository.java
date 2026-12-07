package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.DesignPricing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DesignPricingRepository extends JpaRepository<DesignPricing, Long> {

    List<DesignPricing> findByCustomProductCustomProductIdOrderByCreatedAtDesc(Long customProductId);
}
