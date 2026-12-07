package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.MemberAddress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MemberAddressRepository extends JpaRepository<MemberAddress, Long> {

    @Query("""
            select address
            from MemberAddress address
            where address.member.memberId = :memberId
            order by address.isDefault desc, address.updatedAt desc
            """)
    List<MemberAddress> findByMemberMemberIdOrderByIsDefaultDescUpdatedAtDesc(@Param("memberId") Long memberId);

    Optional<MemberAddress> findByAddressIdAndMemberMemberId(Long addressId, Long memberId);
}
