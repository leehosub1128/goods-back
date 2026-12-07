package org.kyungmin.goodsboys.commerce.repository;

import java.util.List;
import java.util.Optional;

import org.kyungmin.goodsboys.commerce.entity.ProductLike;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ProductLikeRepository extends JpaRepository<ProductLike, Long> {
    @Query("select l.product.productId as productId, count(l) as likeCount from ProductLike l where l.product.productId in :ids group by l.product.productId")
    java.util.List<ProductLikeCount> countForProducts(@org.springframework.data.repository.query.Param("ids") java.util.List<Long> ids);

    Optional<ProductLike> findByProductProductIdAndMemberMemberId(Long productId, Long memberId);

    @Query("select pl.product.productId from ProductLike pl where pl.member.memberId = :memberId")
    List<Long> findProductIdsByMemberMemberId(@Param("memberId") Long memberId);

    @Query("select pl.product.productId as productId, count(pl) as likeCount from ProductLike pl group by pl.product.productId")
    List<ProductLikeCount> countByProduct();

    long countByProductProductId(Long productId);

    interface ProductLikeCount {
        Long getProductId();
        long getLikeCount();
    }
}
