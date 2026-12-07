package com.duribeon.repository;

import com.duribeon.entity.Member;
import com.duribeon.entity.RefreshToken;
import jakarta.persistence.EntityManager;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class RefreshTokenRepository {
  private final JdbcTemplate db;

  private final EntityManager em;

  RefreshTokenRepository(JdbcTemplate db, EntityManager em) {
    this.db = db;
    this.em = em;
  }

  @Transactional
  public void save(String digest, UUID member, OffsetDateTime expiresAt) {
    em.persist(new RefreshToken(digest, em.getReference(Member.class, member), expiresAt));
  }

  public List<UUID> lockValid(String digest) {
    return db.queryForList(
        "select member_id from refresh_tokens where token_hash=? and expires_at>current_timestamp"
            + " for update",
        UUID.class,
        digest);
  }

  public int delete(String digest) {
    return db.update("delete from refresh_tokens where token_hash=?", digest);
  }
}
