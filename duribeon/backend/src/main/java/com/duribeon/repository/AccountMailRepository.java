package com.duribeon.repository;

import static org.springframework.http.HttpStatus.TOO_MANY_REQUESTS;

import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

@Repository
public class AccountMailRepository {
  private final JdbcTemplate db;

  public AccountMailRepository(JdbcTemplate db) {
    this.db = db;
  }

  public record Challenge(
      UUID member,
      String codeHash,
      int attempts,
      OffsetDateTime expiry,
      OffsetDateTime sent,
      OffsetDateTime window,
      int sends) {}

  public Optional<Challenge> lock(String email, String purpose) {
    return db
        .query(
            "select member_id,code_hash,attempts,expires_at,sent_at,window_start,sends from"
                + " account_mail where email=? and purpose=? for update",
            (r, i) ->
                new Challenge(
                    r.getObject(1, UUID.class),
                    r.getString(2),
                    r.getInt(3),
                    r.getObject(4, OffsetDateTime.class),
                    r.getObject(5, OffsetDateTime.class),
                    r.getObject(6, OffsetDateTime.class),
                    r.getInt(7)),
            email,
            purpose)
        .stream()
        .findFirst();
  }

  public boolean reserve(String email, String purpose, UUID member, String hash) {
    var now = OffsetDateTime.now();
    db.update("delete from account_mail where expires_at<?", now.minusDays(1));
    var c = lock(email, purpose).orElse(null);
    if (c == null) {
      try {
        db.update(
            "insert into"
                + " account_mail(email,purpose,member_id,sent_at,window_start,sends,attempts,expires_at,code_hash)"
                + " values(?,?,?,?,?,1,0,?,?)",
            email,
            purpose,
            member,
            now,
            now,
            now.plusMinutes(10),
            hash);
      } catch (DuplicateKeyException e) {
        throw new ResponseStatusException(TOO_MANY_REQUESTS);
      }
    } else {
      boolean sameHour = c.window().isAfter(now.minusHours(1));
      if (c.sent().isAfter(now.minusMinutes(1)) || (sameHour && c.sends() >= 5)) return false;
      db.update(
          "update account_mail set"
              + " member_id=?,sent_at=?,window_start=?,sends=?,attempts=0,expires_at=?,code_hash=?,proof_hash=null"
              + " where email=? and purpose=?",
          member,
          now,
          sameHour ? c.window() : now,
          sameHour ? c.sends() + 1 : 1,
          now.plusMinutes(10),
          hash,
          email,
          purpose);
    }
    return true;
  }

  public void miss(String email, String purpose) {
    db.update(
        "update account_mail set attempts=attempts+1 where email=? and purpose=?", email, purpose);
  }

  public void verified(String email, String purpose, String proof) {
    db.update(
        "update account_mail set code_hash=null,proof_hash=?,expires_at=? where email=? and"
            + " purpose=?",
        proof,
        OffsetDateTime.now().plusMinutes(15),
        email,
        purpose);
  }

  public boolean consumeSignup(String email, String proof) {
    return db.update(
            "delete from account_mail where email=? and purpose='signup' and proof_hash=? and"
                + " expires_at>current_timestamp",
            email,
            proof)
        == 1;
  }
}
