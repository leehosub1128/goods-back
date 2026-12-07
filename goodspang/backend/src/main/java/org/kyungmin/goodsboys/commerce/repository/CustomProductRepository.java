package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.CustomProductStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CustomProductRepository extends JpaRepository<CustomProduct, Long> {

    interface DesignSummary {
        String getAiDesignId();
        Long getCustomProductId();
        String getDetailDescription();
    }

    @org.springframework.data.jpa.repository.Query("""
        select c.designDraft.aiDesignId as aiDesignId, c.customProductId as customProductId,
               c.detailDescription as detailDescription from CustomProduct c
        where c.designDraft.aiDesignId in :ids and c.customProductId =
          (select max(c2.customProductId) from CustomProduct c2 where c2.designDraft.aiDesignId = c.designDraft.aiDesignId)
        """)
    List<DesignSummary> findLatestForDesigns(@org.springframework.data.repository.query.Param("ids") List<String> ids);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select c from CustomProduct c where c.customProductId = :id")
    Optional<CustomProduct> findForUpdate(@org.springframework.data.repository.query.Param("id") Long id);

    List<CustomProduct> findByMemberMemberIdOrderByCreatedAtDesc(Long memberId);

    // 같은 디자인으로 커스텀상품이 2건 이상 존재하는 실데이터가 있어(유니크 제약 없음),
    // 단건 파생쿼리는 NonUniqueResultException으로 조회 자체를 500내던 것을 최신 1건으로 고정
    Optional<CustomProduct> findTopByDesignDraftAiDesignIdOrderByCustomProductIdDesc(String aiDesignId);

    Optional<CustomProduct> findBySubmissionKey(String submissionKey);

    List<CustomProduct> findByStatusOrderByCreatedAtDesc(CustomProductStatus status);

    long countByStatus(CustomProductStatus status);
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"member", "product", "product.category", "designDraft"})
    org.springframework.data.domain.Page<CustomProduct> findByStatus(CustomProductStatus status, org.springframework.data.domain.Pageable pageable);
    @Override
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"member", "product", "product.category", "designDraft"})
    org.springframework.data.domain.Page<CustomProduct> findAll(org.springframework.data.domain.Pageable pageable);

    @org.springframework.data.jpa.repository.Query(value = """
        select p.member_id, count(*) from custom_product p
        join jsonb_to_recordset(cast(:cutoffs as jsonb)) as f(member_id bigint, since timestamp)
          on p.member_id = f.member_id and p.published_at > f.since
        where p.published_at <= :until and p.status = 'APPROVED' group by p.member_id
        """, nativeQuery = true)
    List<Object[]> countNewProducts(@org.springframework.data.repository.query.Param("cutoffs") String cutoffs,
            @org.springframework.data.repository.query.Param("until") java.time.LocalDateTime until);

    Optional<CustomProduct> findByPublishedProductId(Long productId);
    List<CustomProduct> findByMemberMemberIdAndPublishedProductIdIsNotNull(Long memberId);
}

