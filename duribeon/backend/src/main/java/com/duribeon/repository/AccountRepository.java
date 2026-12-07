package com.duribeon.repository;

import com.duribeon.entity.CloudCleanup;
import com.duribeon.entity.Member;
import com.duribeon.entity.PasswordResetToken;
import jakarta.persistence.EntityManager;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

@Repository
public class AccountRepository {
  private final JdbcTemplate db;

  private final EntityManager em;
  private final FriendGroupRepository groups;

  AccountRepository(JdbcTemplate db, EntityManager em, FriendGroupRepository groups) {
    this.db = db;
    this.em = em;
    this.groups = groups;
  }

  public void recoveryInfo(UUID id, String login, String name, String phone) {
    try {
      int rows =
          db.update(
              "update members set login_id=coalesce(login_id,?),real_name=?,phone_number=? where"
                  + " id=? and (login_id is null or login_id=?)",
              login,
              name,
              phone,
              id,
              login);
      if (rows != 1) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "기존 아이디를 확인해 주세요.");
    } catch (DuplicateKeyException e) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 사용 중인 아이디입니다.");
    }
  }

  public void replaceResetToken(UUID id, String hash, OffsetDateTime now, OffsetDateTime expires) {
    PasswordResetToken token = em.find(PasswordResetToken.class, id);
    if (token == null) {
      token = new PasswordResetToken(em.getReference(Member.class, id));
      token.issue(hash, now, expires);
      em.persist(token);
    } else {
      token.issue(hash, now, expires);
    }
  }

  public List<UUID> lockValidResetToken(String hash) {
    return db.queryForList(
        "select member_id from reset_tokens where token_hash=? and expires_at>current_timestamp"
            + " for update",
        UUID.class,
        hash);
  }

  public void resetPassword(UUID id, String passwordHash) {
    db.update("update members set password_hash=? where id=?", passwordHash, id);
    db.update("delete from reset_tokens where member_id=?", id);
    db.update("delete from refresh_tokens where member_id=?", id);
  }

  public void deleteAccount(UUID id) {
    groups.lockMember(id);
    var rooms = groups.lockRoomsForDeletion(id);
    var rows = db.queryForList("select cloud_id from discoveries where member_id=? for update", id);
    for (var row : rows)
      if (row.get("cloud_id") != null) em.persist(new CloudCleanup((String) row.get("cloud_id")));
    db.update("delete from members where id=?", id);
    groups.afterAccountRemoval(rooms);
  }
}
