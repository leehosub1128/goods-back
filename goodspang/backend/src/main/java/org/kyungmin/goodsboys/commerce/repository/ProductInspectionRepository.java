package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.ProductInspection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ProductInspectionRepository extends JpaRepository<ProductInspection, Long> {

    List<ProductInspection> findByCustomProductCustomProductIdOrderByCreatedAtDesc(Long customProductId);
}
