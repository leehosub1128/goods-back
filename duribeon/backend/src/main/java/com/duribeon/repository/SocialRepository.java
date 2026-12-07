package com.duribeon.repository;

import static org.springframework.http.HttpStatus.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

@Repository
public class SocialRepository {
  private final JdbcTemplate db;

  public SocialRepository(JdbcTemplate db) {
    this.db = db;
  }

  public record Flow(String state, String provider, String returnTo, String subject) {}

  public void start(String state, String provider, String verifier, String returnTo) {
    db.update("delete from social_flows where expires_at <= current_timestamp");
    db.update(
        "insert into social_flows(state_hash,provider,verifier_hash,return_to,expires_at) values"
            + " (?,?,?,?,?)",
        state,
        provider,
        verifier,
        returnTo,
        expiry());
  }

  private OffsetDateTime expiry() {
    return OffsetDateTime.now().plusMinutes(10);
  }

  public void open(String state, String provider, String browser) {
    require(
        db.update(
            "update social_flows set browser_hash=? where state_hash=? and provider=? and"
                + " browser_hash is null and expires_at>current_timestamp",
            browser,
            state,
            provider));
  }

  public Flow callback(String state, String provider, String browser) {
    return lock(
        "state_hash=? and provider=? and browser_hash=? and ticket_hash is null",
        state,
        provider,
        browser);
  }

  public void complete(String state, String ticket, String subject) {
    db.update(
        "update social_flows set browser_hash=null,ticket_hash=?,subject=?,expires_at=? where"
            + " state_hash=?",
        ticket,
        subject,
        expiry(),
        state);
  }

  public Flow exchange(String ticket, String verifier) {
    return lock("ticket_hash=? and verifier_hash=?", ticket, verifier);
  }

  public List<UUID> member(Flow f) {
    return db.queryForList(
        "select member_id from social_identities where provider=? and subject=?",
        UUID.class,
        f.provider,
        f.subject);
  }

  public void register(Flow f, String registration) {
    db.update(
        "update social_flows set registration_hash=?,ticket_hash=null,expires_at=? where"
            + " state_hash=?",
        registration,
        expiry(),
        f.state);
  }

  public void link(String registration, UUID member) {
    Flow f = lock("registration_hash=?", registration);
    try {
      db.update(
          "insert into social_identities(provider,subject,member_id) values(?,?,?)",
          f.provider,
          f.subject,
          member);
    } catch (DataIntegrityViolationException e) {
      throw new ResponseStatusException(CONFLICT, "이미 연결된 소셜 계정입니다.");
    }
    remove(f);
  }

  public void remove(Flow f) {
    db.update("delete from social_flows where state_hash=?", f.state);
  }

  private Flow lock(String condition, Object... args) {
    var rows =
        db.query(
            "select state_hash,provider,return_to,subject from social_flows where"
                + " expires_at>current_timestamp and "
                + condition
                + " for update",
            (r, i) -> new Flow(r.getString(1), r.getString(2), r.getString(3), r.getString(4)),
            args);
    require(rows.size());
    return rows.getFirst();
  }

  private void require(int count) {
    if (count != 1) throw new ResponseStatusException(UNAUTHORIZED, "로그인을 다시 시작해 주세요.");
  }
}
