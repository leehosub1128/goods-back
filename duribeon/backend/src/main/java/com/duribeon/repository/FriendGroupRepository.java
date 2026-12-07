package com.duribeon.repository;

import com.duribeon.dto.FriendGroup;
import com.duribeon.entity.FriendRoom;
import com.duribeon.entity.FriendRoomMember;
import com.duribeon.entity.Member;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class FriendGroupRepository {
  private final EntityManager em;
  private final JdbcTemplate db;
  private static final String MINE =
      """
      select g.id,g.name,g.invite_code,g.updated_at,
      (select count(*) from friend_room_members m where m.room_id=g.id) as member_count,
      (select count(*) from story_rooms sr join discoveries d on d.id=sr.discovery_id join friend_room_members a on a.room_id=sr.room_id and a.member_id=d.member_id where sr.room_id=g.id and d.confirmed and not d.hidden) as record_count
      from friend_rooms g join friend_room_members mine on mine.room_id=g.id where mine.member_id=?
      """;
  private static final RowMapper<FriendGroup> GROUP =
      (rs, i) ->
          new FriendGroup(
              rs.getLong("id"),
              rs.getString("name"),
              rs.getString("invite_code"),
              rs.getInt("member_count"),
              rs.getInt("record_count"),
              null,
              rs.getObject("updated_at", OffsetDateTime.class));

  public List<FriendGroup> list(UUID member) {
    return db.query(MINE + " order by g.updated_at desc,g.id desc", GROUP, member);
  }

  public Optional<FriendGroup> byId(UUID member, long id) {
    return db.query(MINE + " and g.id=?", GROUP, member, id).stream().findFirst();
  }

  public Optional<FriendGroup> alreadyJoined(UUID member, String code) {
    return db.query(MINE + " and g.invite_code=?", GROUP, member, code).stream().findFirst();
  }

  public List<FriendGroup.Resident> members(long id) {
    // A room's first surviving member is its owner; an account deletion transfers the role.
    return db.query(
        """
select m.id,m.nickname,f.joined_at from friend_room_members f join members m on m.id=f.member_id
where f.room_id=? order by f.id
""",
        (rs, i) ->
            new FriendGroup.Resident(
                rs.getObject("id", UUID.class),
                rs.getString("nickname"),
                i == 0 ? "OWNER" : "MEMBER",
                rs.getObject("joined_at", OffsetDateTime.class)),
        id);
  }

  public Member lockMember(UUID id) {
    return em.find(Member.class, id, LockModeType.PESSIMISTIC_WRITE);
  }

  public Optional<FriendRoom> lockRoom(String code) {
    return em
        .createQuery("select g from FriendRoom g where g.inviteCode=:code", FriendRoom.class)
        .setParameter("code", code)
        .setLockMode(LockModeType.PESSIMISTIC_WRITE)
        .getResultList()
        .stream()
        .findFirst();
  }

  public boolean tryCreate(String name, String code, OffsetDateTime now) {
    return db.update(
            """
insert into friend_rooms(name,invite_code,updated_at) values (?,?,?) on conflict do nothing
""",
            name,
            code,
            now)
        == 1;
  }

  public int size(long id) {
    return db.queryForObject(
        "select count(*) from friend_room_members where room_id=?", Integer.class, id);
  }

  public void addMember(FriendRoom room, Member member, OffsetDateTime now) {
    em.persist(new FriendRoomMember(room, member, now));
    room.membershipChanged(now);
    em.flush();
  }

  public boolean tooManyMisses(UUID member, OffsetDateTime since) {
    return Boolean.TRUE.equals(
        db.queryForObject(
            """
            select exists(select 1 from friend_room_invite_failures
            where member_id=? and window_start>? and failures>=10)
            """,
            Boolean.class,
            member,
            since));
  }

  public void miss(UUID member, OffsetDateTime now, OffsetDateTime since) {
    if (db.update(
            """
update friend_room_invite_failures set failures=case when window_start<=? then 1 else failures+1 end,
window_start=case when window_start<=? then ? else window_start end where member_id=?
""",
            since,
            since,
            now,
            member)
        == 0) {
      db.update(
          "insert into friend_room_invite_failures(member_id,window_start,failures) values(?,?,1)",
          member,
          now);
    }
  }

  public List<Long> lockRoomsForDeletion(UUID member) {
    return db.queryForList(
        """
        select g.id from friend_rooms g where exists
        (select 1 from friend_room_members m where m.room_id=g.id and m.member_id=?)
        order by g.id for update
        """,
        Long.class,
        member);
  }

  public void afterAccountRemoval(List<Long> rooms) {
    var now = OffsetDateTime.now();
    for (long id : rooms) {
      if (db.update(
              """
delete from friend_rooms where id=? and not exists(select 1 from friend_room_members where room_id=?)
""",
              id,
              id)
          == 0) db.update("update friend_rooms set updated_at=? where id=?", now, id);
    }
  }
}
