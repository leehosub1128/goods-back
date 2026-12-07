package com.duribeon.repository;

import com.duribeon.entity.Member;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface MemberRepository extends JpaRepository<Member, UUID> {
  Optional<Member> findByEmail(String email);

  Optional<Member> findByLoginId(String loginId);

  @Transactional
  @Modifying
  @Query("update Member m set m.nickname = :nickname where m.id = :id")
  void updateNickname(UUID id, String nickname);
}
