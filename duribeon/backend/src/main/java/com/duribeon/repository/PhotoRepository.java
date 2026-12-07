package com.duribeon.repository;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PhotoRepository {
  private final JdbcTemplate db;

  PhotoRepository(JdbcTemplate db) {
    this.db = db;
  }

  public List<UUID> pendingUploads() {
    return db.queryForList(
        "select id from discoveries where photo is not null order by created_at limit 4",
        UUID.class);
  }

  public List<Map<String, Object>> lockPhoto(UUID id) {
    return db.queryForList(
        "select photo from discoveries where id=? and photo is not null for update", id);
  }

  public void markUploaded(String cloudId, UUID id) {
    db.update("update discoveries set photo=null,cloud_id=? where id=?", cloudId, id);
  }

  public List<String> pendingDeletes() {
    return db.queryForList("select cloud_id from cloud_cleanup limit 8", String.class);
  }

  public void markDeleted(String id) {
    db.update("delete from cloud_cleanup where cloud_id=?", id);
  }
}
