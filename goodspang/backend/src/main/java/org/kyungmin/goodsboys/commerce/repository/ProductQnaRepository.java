package org.kyungmin.goodsboys.commerce.repository;

import java.util.List;

import org.kyungmin.goodsboys.commerce.entity.ProductQna;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProductQnaRepository extends JpaRepository<ProductQna, Long> {

    List<ProductQna> findByProductProductIdOrderByCreatedAtDesc(Long productId);

    List<ProductQna> findAllByOrderByCreatedAtDesc();
}
