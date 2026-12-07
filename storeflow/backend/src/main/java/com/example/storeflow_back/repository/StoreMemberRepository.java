package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.StoreMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StoreMemberRepository extends JpaRepository<StoreMember, Long> {

    long deleteByStoreStoreIdAndMemberMemberId(Long storeId, Long memberId);

    boolean existsByStoreStoreIdAndMemberMemberId(Long storeId, Long memberId);

    List<StoreMember> findByMemberMemberIdAndStoreDeletedFalseOrderByJoinedAtDesc(Long memberId);

    List<StoreMember> findByStoreStoreIdAndMemberRoleAndMemberDeletedFalseOrderByMemberName(Long storeId, MemberRole role);

    @Query("select storeMember.member.memberId from StoreMember storeMember where storeMember.store.storeId = :storeId and storeMember.member.deleted = false")
    List<Long> findActiveMemberIdsByStoreId(@Param("storeId") Long storeId);
}
