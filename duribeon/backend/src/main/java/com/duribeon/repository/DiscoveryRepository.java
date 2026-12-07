package com.duribeon.repository;

import com.duribeon.ai.Gemini;
import com.duribeon.common.Access;
import com.duribeon.dto.DiscoveryResponse;
import com.duribeon.entity.CloudCleanup;
import com.duribeon.entity.Discovery;
import com.duribeon.entity.Member;
import com.duribeon.entity.Spot;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class DiscoveryRepository {
  public static final String CARDS =
      """
select d.id,d.spot_id,s.name as spot_name,m.nickname as author,d.ai_type,d.ai_description,
       d.category,d.story,d.observed_on,d.confirmed,d.is_public,
       case when d.photo is not null or d.cloud_id is not null then concat('/discoveries/',cast(d.id as varchar),'/photo') end as photo_url,
       case when exists(select 1 from discovery_videos v where v.discovery_id=d.id)
            then concat('/discoveries/',cast(d.id as varchar),'/video') end as video_url,
       d.with_whom,d.why,d.observed_kind,d.member_id=? as mine,
       (select count(*) from discovery_likes l where l.discovery_id=d.id) as like_count,
       exists(select 1 from discovery_likes l where l.discovery_id=d.id and l.member_id=?) as liked_by_me,
       exists(select 1 from story_rooms sr where sr.discovery_id=d.id) as friends
from discoveries d join members m on m.id=d.member_id join spots s on s.id=d.spot_id
""";
  // Both the author and reader must still belong to a selected room.
  private static final String ROOM = "exists(select 1 from story_rooms sr join friend_room_members a on a.room_id=sr.room_id " +
      "join friend_room_members v on v.room_id=sr.room_id where sr.discovery_id=d.id and a.member_id=d.member_id and v.member_id=?)";
  private static final String SHARED = "d.confirmed and not d.hidden and (d.is_public or " + ROOM + ")";
  private final JdbcTemplate db;
  private final EntityManager em;
  private static final RowMapper<DiscoveryResponse> CARD =
      DataClassRowMapper.newInstance(DiscoveryResponse.class);

  DiscoveryRepository(JdbcTemplate db, EntityManager em) {
    this.db = db;
    this.em = em;
  }

  public Map<String, String> questStamps(UUID owner) {
    return db.query(
        "select quest_id, claimed_at from member_quest_stamps where member_id=?",
        rs -> {
          var stamps = new HashMap<String, String>();
          while (rs.next()) {
            stamps.put(rs.getString("quest_id"), rs.getTimestamp("claimed_at").toInstant().toString());
          }
          return stamps;
        },
        owner);
  }

  public int confirm(
      UUID id,
      UUID owner,
      String category,
      String story,
      LocalDate date,
      boolean publish,
      String withWhom,
      String why) {
    return em.createQuery(
            "update Discovery d set"
                + " d.confirmed=true,d.category=:category,d.story=:story,d.observedOn=:date,d.published=:publish,d.withWhom=:withWhom,d.why=:why"
                + " where d.id=:id and d.member.id=:owner and not d.confirmed")
        .setParameter("category", category)
        .setParameter("story", story)
        .setParameter("date", date)
        .setParameter("publish", publish)
        .setParameter("withWhom", withWhom)
        .setParameter("why", why)
        .setParameter("id", id)
        .setParameter("owner", owner)
        .executeUpdate();
  }

  public int moderate(UUID id, boolean hidden) {
    return em.createQuery("update Discovery d set d.hidden=:hidden where d.id=:id")
        .setParameter("hidden", hidden)
        .setParameter("id", id)
        .executeUpdate();
  }

  @Transactional
  public void createDraft(
      UUID id,
      UUID owner,
      long spotId,
      byte[] bytes,
      byte[] video,
      String observedKind,
      Optional<Gemini.Suggestion> suggestion) {
    em.persist(
        new Discovery(
            id,
            em.getReference(Member.class, owner),
            em.getReference(Spot.class, spotId),
            bytes,
            observedKind,
            suggestion.map(Gemini.Suggestion::category).orElse(null),
            suggestion.map(Gemini.Suggestion::description).orElse(null)));
    if (video != null) {
      em.flush();
      db.update("insert into discovery_videos(discovery_id,content) values (?,?)", id, video);
    }
  }

  public List<DiscoveryResponse> publicRecords(long spotId, UUID viewer) {
    return db.query(
        CARDS
            + " where d.spot_id=? and " + SHARED + " order by"
            + " d.observed_on desc,d.created_at desc",
        CARD,
        viewer,
        viewer,
        spotId, viewer);
  }

  public record RoomCard(@com.fasterxml.jackson.annotation.JsonUnwrapped DiscoveryResponse card,
      double spot_lat, double spot_lng,String shared_by,String shared_at) {}
  public List<RoomCard> roomCards(long room,UUID viewer) {
    String sql = CARDS.replace("select d.id,", "select s.latitude,s.longitude,d.created_at,d.id,") +
        " join story_rooms sr on sr.discovery_id=d.id join friend_room_members a on a.room_id=sr.room_id and a.member_id=d.member_id " +
        "join friend_room_members v on v.room_id=sr.room_id where v.member_id=? and sr.room_id=? and d.confirmed and not d.hidden order by d.created_at desc";
    return db.query(sql,(r,n)->new RoomCard(CARD.mapRow(r,n),r.getDouble("latitude"),r.getDouble("longitude"),
        r.getString("author"),r.getString("created_at")),viewer,viewer,viewer,room);
  }

  public List<String> collectedTypes(UUID owner) {
    return em.createQuery(
            "select distinct d.category from Discovery d where d.member.id=:owner and d.confirmed"
                + " order by d.category",
            String.class)
        .setParameter("owner", owner)
        .getResultList();
  }

  public DiscoveryResponse visibleCard(UUID id, UUID owner) {
    return db
        .query(
            CARDS
                + " where d.id=? and (d.member_id=? or (" + SHARED + "))",
            CARD,
            owner,
            owner,
            id,
            owner, owner)
        .stream()
        .findFirst()
        .orElseThrow(Access::missing);
  }

  public DiscoveryResponse ownerCard(UUID id, UUID owner) {
    return db
        .query(CARDS + " where d.id=? and d.member_id=?", CARD, owner, owner, id, owner)
        .stream()
        .findFirst()
        .orElseThrow(Access::missing);
  }

  public DiscoveryResponse shareableCard(UUID id, UUID owner) {
    return db
        .query(
            CARDS + " where d.id=? and d.member_id=? and d.confirmed",
            CARD,
            owner,
            owner,
            id,
            owner)
        .stream()
        .findFirst()
        .orElseThrow(Access::missing);
  }

  public int visibility(UUID id, UUID owner, boolean publish) {
    return db.update(
        "update discoveries set is_public=? where id=? and member_id=? and confirmed",
        publish,
        id,
        owner);
  }

  public Map<String, Object> visiblePhoto(UUID id, UUID owner) {
    var rows =
        db.queryForList(
            "select photo,cloud_id from discoveries d where d.id=? and (d.member_id=? or ("+SHARED+"))",
            id,
            owner, owner);
    if (rows.isEmpty()
        || (rows.getFirst().get("photo") == null && rows.getFirst().get("cloud_id") == null))
      throw Access.missing();
    return rows.getFirst();
  }

  public byte[] visibleVideo(UUID id, UUID viewer) {
    return db.query("""
        select v.content from discovery_videos v join discoveries d on d.id=v.discovery_id
        where d.id=? and (d.member_id=? or (
        """ + SHARED + "))", (row, i) -> row.getBytes(1), id, viewer, viewer).stream().findFirst().orElseThrow(Access::missing);
  }

  public void setLike(UUID id, UUID member, boolean liked) {
    requireShared(id, member);
    if (liked) {
      db.update(
          "insert into discovery_likes(discovery_id,member_id) select ?,? where not exists (select"
              + " 1 from discovery_likes where discovery_id=? and member_id=?)",
          id,
          member,
          id,
          member);
    } else {
      db.update("delete from discovery_likes where discovery_id=? and member_id=?", id, member);
    }
  }

  public void requireShared(UUID id, UUID viewer) {
    if (db.queryForList("select d.id from discoveries d where d.id=? and ("+SHARED+") for update",UUID.class,id,viewer).isEmpty()) throw Access.missing();
  }

  public List<Long> rooms(UUID id, UUID owner) {
    ownerCard(id,owner);
    return db.queryForList("select room_id from story_rooms where discovery_id=? order by room_id",Long.class,id);
  }

  public void replaceRooms(UUID id, UUID owner, boolean publish, List<Long> rooms) {
    if (publish && rooms != null && !rooms.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
    db.update("delete from story_rooms where discovery_id=?",id);
    if (rooms == null) return;
    for (long room : new java.util.LinkedHashSet<>(rooms)) {
      if (db.update("insert into story_rooms(discovery_id,room_id) select ?,room_id from friend_room_members where room_id=? and member_id=?",id,room,owner)!=1) throw Access.missing();
    }
  }

  public record Comment(long id,String author,String body) {}
  public List<Comment> comments(UUID id,UUID viewer) {
    requireShared(id,viewer);
    return db.query("select c.id,m.nickname,c.body from story_comments c join members m on m.id=c.member_id where c.discovery_id=? order by c.id", (r,n)->new Comment(r.getLong(1),r.getString(2),r.getString(3)),id);
  }
  public void comment(UUID id,UUID viewer,String body) {
    requireShared(id,viewer);
    db.update("insert into story_comments(discovery_id,member_id,body) values (?,?,?)",id,viewer,body.strip());
  }

  public void delete(UUID id, UUID owner, boolean draftOnly) {
    var rows =
        db.queryForList(
            "select cloud_id from discoveries where id=? and member_id=? and (not ? or not"
                + " confirmed) for update",
            id,
            owner,
            draftOnly);
    if (rows.isEmpty()) throw Access.missing();
    Object cloudId = rows.getFirst().get("cloud_id");
    if (cloudId != null) em.persist(new CloudCleanup((String) cloudId));
    db.update("delete from discoveries where id=?", id);
  }

  public List<DiscoveryResponse> collection(UUID owner) {
    return db.query(
        CARDS + " where d.member_id=? and confirmed order by observed_on desc,d.created_at desc",
        CARD,
        owner,
        owner,
        owner);
  }
}
