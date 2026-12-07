package com.duribeon.service;

import static org.springframework.http.HttpStatus.*;

import com.duribeon.dto.FriendGroup;
import com.duribeon.entity.Member;
import com.duribeon.repository.FriendGroupRepository;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FriendGroupService {
  private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  private static final SecureRandom RANDOM = new SecureRandom();
  private final FriendGroupRepository groups;
  private final com.duribeon.repository.DiscoveryRepository discoveries;

  public List<FriendGroup> list(UUID member) {
    return groups.list(member);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public FriendGroup.Detail detail(UUID member, long id) {
    var group = groups.byId(member, id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    return new FriendGroup.Detail(group, groups.members(id), discoveries.roomCards(id,member));
  }

  @Transactional
  public FriendGroup create(UUID memberId, String name) {
    var member = lockMember(memberId);
    var now = OffsetDateTime.now();
    for (int attempt = 0; attempt < 10; attempt++) {
      var code = new StringBuilder(6);
      for (int i = 0; i < 6; i++) code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
      if (groups.tryCreate(name, code.toString(), now)) {
        var room = groups.lockRoom(code.toString()).orElseThrow();
        groups.addMember(room, member, now);
        return groups.byId(memberId, room.getId()).orElseThrow();
      }
    }
    throw new ResponseStatusException(SERVICE_UNAVAILABLE, "잠시 후 방을 다시 만들어 주세요.");
  }

  @Transactional
  public Optional<FriendGroup> join(UUID memberId, String code) {
    var member = lockMember(memberId);
    var existing = groups.alreadyJoined(memberId, code);
    if (existing.isPresent()) return existing;
    var now = OffsetDateTime.now();
    var since = now.minusMinutes(1);
    if (groups.tooManyMisses(memberId, since)) throw new ResponseStatusException(TOO_MANY_REQUESTS);
    var found = groups.lockRoom(code);
    if (found.isEmpty()) {
      groups.miss(memberId, now, since);
      return Optional.empty();
    }
    var room = found.get();
    if (groups.size(room.getId()) >= 30) throw new ResponseStatusException(CONFLICT, "방 정원이 찼습니다.");
    groups.addMember(room, member, OffsetDateTime.now());
    return groups.byId(memberId, room.getId());
  }

  private Member lockMember(UUID member) {
    var found = groups.lockMember(member);
    if (found == null) throw new ResponseStatusException(UNAUTHORIZED);
    return found;
  }
}
