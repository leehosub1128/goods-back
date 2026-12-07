package org.kyungmin.goodsboys.content.repository;

import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.DesignReviewStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AiDesignDocumentRepository extends JpaRepository<AiDesignDocument, String> {
    Page<AiDesignDocument> findByMemberIdInAndReviewStatusOrderByUpdatedAtDescAiDesignIdDesc(
            List<Long> memberIds, DesignReviewStatus reviewStatus, Pageable pageable);

    List<AiDesignDocument> findByMemberIdInAndReviewStatusOrderByUpdatedAtDesc(
            List<Long> memberIds, DesignReviewStatus reviewStatus);

    @Query("select distinct d.memberId from AiDesignDocument d where d.reviewStatus = :status")
    List<Long> findDesignerIds(@Param("status") DesignReviewStatus status);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select d from AiDesignDocument d where d.aiDesignId = :id")
    java.util.Optional<AiDesignDocument> findForUpdate(@org.springframework.data.repository.query.Param("id") String id);

    List<AiDesignDocument> findByMemberIdOrderByUpdatedAtDesc(Long memberId);

    List<AiDesignDocument> findByMemberIdAndReviewStatusOrderByUpdatedAtDesc(
            Long memberId, DesignReviewStatus reviewStatus);

    Page<AiDesignDocument> findByReviewStatusOrderByUpdatedAtDesc(
            DesignReviewStatus reviewStatus, Pageable pageable);

    long countByMemberId(Long memberId);
    boolean existsByMemberIdAndProductId(Long memberId, Long productId);
    @Query(value = "select d.memberId from AiDesignDocument d where d.reviewStatus = :reviewStatus group by d.memberId order by max(d.updatedAt) desc, d.memberId desc", countQuery = "select count(distinct d.memberId) from AiDesignDocument d where d.reviewStatus = :reviewStatus")
    Page<Long> designerIdsByReviewStatus(@Param("reviewStatus") DesignReviewStatus reviewStatus, Pageable pageable);
    @Query(value = "select d.memberId from AiDesignDocument d where d.reviewStatus = :reviewStatus and d.memberId in :ids group by d.memberId order by max(d.updatedAt) desc, d.memberId desc", countQuery = "select count(distinct d.memberId) from AiDesignDocument d where d.reviewStatus = :reviewStatus and d.memberId in :ids")
    Page<Long> designerIdsMatchingByReviewStatus(
            @Param("ids") List<Long> ids,
            @Param("reviewStatus") DesignReviewStatus reviewStatus,
            Pageable pageable);

    @org.springframework.data.jpa.repository.Query(value = """
        select d.member_id, count(*) from ai_design_document d
        join jsonb_to_recordset(cast(:cutoffs as jsonb)) as f(member_id bigint, since timestamp)
          on d.member_id = f.member_id and d.created_at > f.since and d.review_status = 'APPROVED'
        where d.created_at <= :until group by d.member_id
        """, nativeQuery = true)
    List<Object[]> countNewDesigns(@Param("cutoffs") String cutoffs,
            @Param("until") java.time.LocalDateTime until);
}
