package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.DesignDraft;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DesignDraftRepository extends JpaRepository<DesignDraft, Long> {

    List<DesignDraft> findByMemberMemberIdOrderByUpdatedAtDesc(Long memberId);

    Optional<DesignDraft> findByAiDesignId(String aiDesignId);
}
