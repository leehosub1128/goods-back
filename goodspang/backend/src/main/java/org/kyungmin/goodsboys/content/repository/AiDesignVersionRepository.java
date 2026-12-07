package org.kyungmin.goodsboys.content.repository;

import org.kyungmin.goodsboys.content.entity.AiDesignVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AiDesignVersionRepository extends JpaRepository<AiDesignVersion, Long> {

    @Query("""
            select v from AiDesignVersion v join fetch v.aiDesignDocument d
            where d.aiDesignId in :ids and v.versionNo =
              (select max(v2.versionNo) from AiDesignVersion v2 where v2.aiDesignDocument = d)
            """)
    List<AiDesignVersion> findLatestForDesigns(@Param("ids") List<String> ids);

    List<AiDesignVersion> findByAiDesignDocumentAiDesignIdOrderByVersionNoAsc(String aiDesignId);

    Optional<AiDesignVersion> findByAiDesignDocumentAiDesignIdAndVersionNo(String aiDesignId, Integer versionNo);

    Optional<AiDesignVersion> findTopByAiDesignDocumentAiDesignIdOrderByVersionNoDesc(String aiDesignId);

    @Query("""
            select (count(v) > 0)
            from AiDesignVersion v
            join v.aiDesignDocument d
            where d.memberId = :memberId
              and v.versionNo = d.latestVersionNo
              and lower(trim(coalesce(v.designName, ''))) = lower(trim(:designName))
              and (:excludeAiDesignId is null or d.aiDesignId <> :excludeAiDesignId)
            """)
    boolean existsLatestDesignNameByMemberId(
            @Param("memberId") Long memberId,
            @Param("designName") String designName,
            @Param("excludeAiDesignId") String excludeAiDesignId
    );

    void deleteByAiDesignDocumentAiDesignId(String aiDesignId);
}
