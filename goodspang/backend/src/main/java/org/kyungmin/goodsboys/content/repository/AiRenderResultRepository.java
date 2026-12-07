package org.kyungmin.goodsboys.content.repository;

import org.kyungmin.goodsboys.content.entity.AiRenderResult;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AiRenderResultRepository extends JpaRepository<AiRenderResult, String> {

    List<AiRenderResult> findByAiDesignDocumentAiDesignIdOrderByCreatedAtDesc(String aiDesignId);
}
