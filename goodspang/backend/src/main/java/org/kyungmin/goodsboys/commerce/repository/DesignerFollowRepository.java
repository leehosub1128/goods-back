package org.kyungmin.goodsboys.commerce.repository;

import java.util.List;
import java.util.Optional;

import org.kyungmin.goodsboys.commerce.entity.DesignerFollow;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface DesignerFollowRepository extends JpaRepository<DesignerFollow, Long> {
    @Query("select f.followingMember.memberId, count(f) from DesignerFollow f where f.followingMember.memberId in :ids group by f.followingMember.memberId")
    List<Object[]> countForDesigners(@Param("ids") List<Long> ids);

    void deleteByFollowerMemberMemberIdAndFollowingMemberMemberId(Long follower, Long following);

    @Query(value = """
        select m.memberId from Member m where m.memberId in :ids and m.status = :status
        and (:keyword = '' or lower(coalesce(m.nickname, '')) like lower(concat('%', :keyword, '%'))
             or lower(coalesce(m.designerBio, '')) like lower(concat('%', :keyword, '%')))
        order by (select count(f) from DesignerFollow f where f.followingMember = m) desc, m.memberId asc
        """, countQuery = """
        select count(m) from Member m where m.memberId in :ids and m.status = :status
        and (:keyword = '' or lower(coalesce(m.nickname, '')) like lower(concat('%', :keyword, '%'))
             or lower(coalesce(m.designerBio, '')) like lower(concat('%', :keyword, '%')))
        """)
    Page<Long> rankDesignerIds(@Param("ids") List<Long> ids, @Param("keyword") String keyword,
                              @Param("status") MemberStatus status, Pageable pageable);

    @EntityGraph(attributePaths = "followingMember")
    Page<DesignerFollow> findByFollowerMemberMemberIdAndFollowingMemberStatus(Long memberId, MemberStatus status, Pageable pageable);

    @EntityGraph(attributePaths = "followerMember")
    Page<DesignerFollow> findByFollowingMemberMemberIdAndFollowerMemberStatus(Long memberId, MemberStatus status, Pageable pageable);

    long countByFollowerMemberMemberIdAndFollowingMemberStatus(Long memberId, MemberStatus status);
    long countByFollowingMemberMemberIdAndFollowerMemberStatus(Long memberId, MemberStatus status);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "followingMember")
    List<DesignerFollow> findByFollowerMemberMemberId(Long memberId);

    @org.springframework.data.jpa.repository.Modifying
    @Query("update DesignerFollow f set f.lastCheckedAt = :time where f.followerMember.memberId = :memberId and (f.lastCheckedAt is null or f.lastCheckedAt < :time)")
    int markChecked(@Param("memberId") Long memberId, @Param("time") java.time.LocalDateTime time);

    Optional<DesignerFollow> findByFollowerMemberMemberIdAndFollowingMemberMemberId(Long followerMemberId, Long followingMemberId);

    long countByFollowingMemberMemberId(Long followingMemberId);

    @Query("select df.followingMember.memberId from DesignerFollow df where df.followerMember.memberId = :followerMemberId")
    List<Long> findFollowingMemberIdsByFollowerMemberId(@Param("followerMemberId") Long followerMemberId);
}
