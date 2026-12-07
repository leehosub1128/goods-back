package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.MemberBlock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface MemberBlockRepository extends JpaRepository<MemberBlock, Long> {
    boolean existsByBlockerIdAndBlockedId(Long blocker, Long blocked);
    void deleteByBlockerIdAndBlockedId(Long blocker, Long blocked);
    Page<MemberBlock> findByBlockerId(Long blocker, Pageable pageable);
}
