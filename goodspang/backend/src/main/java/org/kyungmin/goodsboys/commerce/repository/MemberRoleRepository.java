package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.MemberRole;
import org.kyungmin.goodsboys.commerce.entity.RoleName;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MemberRoleRepository extends JpaRepository<MemberRole, Long> {
    @Query("select mr.role.roleName from MemberRole mr where mr.member.memberId = :memberId and mr.member.status = :status and mr.member.tokenVersion = :version")
    List<RoleName> findRolesForToken(@Param("memberId") Long memberId,
            @Param("status") org.kyungmin.goodsboys.commerce.entity.MemberStatus status,
            @Param("version") long version);

    @Query("select mr.role.roleName from MemberRole mr where mr.member.memberId = :memberId and mr.member.status = :status")
    List<RoleName> findRoleNamesForMemberStatus(@Param("memberId") Long memberId,
            @Param("status") org.kyungmin.goodsboys.commerce.entity.MemberStatus status);

    @Query("select mr.member.memberId, mr.role.roleName from MemberRole mr where mr.member.memberId in :ids")
    List<Object[]> findRolesForMembers(@Param("ids") List<Long> ids);
    @Query("select mr.role.roleName from MemberRole mr where mr.member.memberId = :memberId")
    List<RoleName> findRoleNamesByMemberId(@Param("memberId") Long memberId);

    boolean existsByMemberMemberIdAndRoleRoleName(Long memberId, RoleName roleName);

    void deleteByMemberMemberIdAndRoleRoleName(Long memberId, RoleName roleName);
}
