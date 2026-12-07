package org.kyungmin.goodsboys.commerce.repository;

import java.util.List;

import org.kyungmin.goodsboys.commerce.entity.ProductReview;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ProductReviewRepository extends JpaRepository<ProductReview, Long> {

    List<ProductReview> findByProductProductIdOrderByCreatedAtDesc(Long productId);

    @Query("select pr.orderItem.orderItemId from ProductReview pr where pr.member.memberId = :memberId")
    List<Long> findOrderItemIdsByMemberMemberId(@Param("memberId") Long memberId);
}
