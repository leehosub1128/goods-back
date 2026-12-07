package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MemberRepository extends JpaRepository<Member, Long> {
    @org.springframework.data.jpa.repository.Query("select m.memberId from Member m where m.status = org.kyungmin.goodsboys.commerce.entity.MemberStatus.ACTIVE")
    java.util.List<Long> findActiveMemberIds();
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select m from Member m where m.providerType = org.kyungmin.goodsboys.commerce.entity.ProviderType.LOCAL and m.providerId = :providerId")
    Optional<Member> findForPasswordReset(@org.springframework.data.repository.query.Param("providerId") String providerId);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select m from Member m where m.memberId = :memberId")
    Optional<Member> findByIdForUpdate(@org.springframework.data.repository.query.Param("memberId") Long memberId);

    @org.springframework.data.jpa.repository.Query("select m.memberId from Member m where lower(coalesce(m.nickname, '')) like lower(concat('%', :keyword, '%')) or lower(coalesce(m.designerBio, '')) like lower(concat('%', :keyword, '%'))")
    java.util.List<Long> searchDesignerIds(@org.springframework.data.repository.query.Param("keyword") String keyword);

    Optional<Member> findByEmail(String email);

    boolean existsByProviderTypeAndProviderId(ProviderType providerType, String providerId);

    boolean existsByEmail(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByNickname(String nickname);

    Optional<Member> findByProviderTypeAndProviderId(ProviderType providerType, String providerId);

    Optional<Member> findByNameAndEmailIgnoreCase(String name, String email);
}
