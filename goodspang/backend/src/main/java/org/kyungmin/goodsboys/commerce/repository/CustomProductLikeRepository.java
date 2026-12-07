package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.CustomProductLike;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CustomProductLikeRepository extends JpaRepository<CustomProductLike, Long> {

    @Query("""
        select l.customProduct.member.memberId, l.customProduct.designDraft.aiDesignId, count(l)
        from CustomProductLike l where l.customProduct.designDraft.aiDesignId in :ids
        group by l.customProduct.member.memberId, l.customProduct.designDraft.aiDesignId
        """)
    List<Object[]> countForDesigns(@Param("ids") List<String> ids);

    @Query("""
        select c.member.memberId, c.designDraft.aiDesignId, count(distinct l.productLikeId)
        from CustomProduct c join ProductLike l on l.product.productId = c.publishedProductId
        where c.designDraft.aiDesignId in :ids
        group by c.member.memberId, c.designDraft.aiDesignId
        """)
    List<Object[]> countPublishedLikesForDesigns(@Param("ids") List<String> ids);

    @Query("""
        select l.customProduct.designDraft.aiDesignId, count(l) from CustomProductLike l
        where l.customProduct.designDraft.aiDesignId in :ids
          and l.customProduct.member.memberId = :memberId
        group by l.customProduct.designDraft.aiDesignId
        """)
    List<Object[]> countForDesigns(@Param("ids") List<String> ids, @Param("memberId") Long memberId);

    @Query("""
        select c.designDraft.aiDesignId, count(distinct l.productLikeId) from CustomProduct c
        join ProductLike l on l.product.productId = c.publishedProductId
        where c.designDraft.aiDesignId in :ids and c.member.memberId = :memberId
        group by c.designDraft.aiDesignId
        """)
    List<Object[]> countPublishedLikesForDesigns(@Param("ids") List<String> ids, @Param("memberId") Long memberId);

    Optional<CustomProductLike> findByCustomProductCustomProductIdAndMemberMemberId(Long customProductId, Long memberId);

    @Query("select cpl.customProduct.customProductId from CustomProductLike cpl where cpl.member.memberId = :memberId")
    List<Long> findCustomProductIdsByMemberMemberId(@Param("memberId") Long memberId);
}
