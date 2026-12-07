package com.duribeon.service;

import static com.duribeon.common.Access.missing;
import static com.duribeon.common.Access.user;
import static com.duribeon.common.Categories.TYPES;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

import com.duribeon.ai.Gemini;
import com.duribeon.dto.CollectionResponse;
import com.duribeon.dto.DiscoveryConfirmationRequest;
import com.duribeon.dto.DiscoveryResponse;
import com.duribeon.dto.DiscoveryVisibilityRequest;
import com.duribeon.dto.ShareCaptionResponse;
import com.duribeon.media.CloudPhotos;
import com.duribeon.media.Photos;
import com.duribeon.repository.DiscoveryRepository;
import com.duribeon.repository.SpotRepository;
import java.security.Principal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class DiscoveryService {

  private final DiscoveryRepository repository;
  private final Photos photos;
  private final com.duribeon.media.Videos videos;
  private final Gemini ai;
  private final CloudPhotos cloud;

  private final SpotRepository spots;

  public DiscoveryResponse draft(
      Principal p, long spotId, MultipartFile photo, MultipartFile video, boolean analyze, String observedKind) {
    if (!spots.existsById(spotId)) throw missing();
    if (observedKind != null && !List.of("now", "memory").contains(observedKind))
      throw new ResponseStatusException(BAD_REQUEST, "관찰 시기를 확인해 주세요.");
    if (photo != null && video != null)
      throw new ResponseStatusException(BAD_REQUEST, "사진 또는 영상 하나를 선택해 주세요.");
    if (photo == null && video == null && !"memory".equals(observedKind))
      throw new ResponseStatusException(BAD_REQUEST, "현재 관찰에는 사진이나 영상이 필요합니다.");
    var clip = video == null ? null : videos.prepare(video);
    byte[] bytes = clip != null ? clip.poster() : photo == null ? null : photos.jpeg(photo);
    var suggestion =
        analyze && photo != null ? ai.analyze(bytes) : Optional.<Gemini.Suggestion>empty();
    UUID id = UUID.randomUUID();
    repository.createDraft(id, user(p), spotId, bytes, clip == null ? null : clip.mp4(), observedKind, suggestion);
    return detail(p, id);
  }

  public DiscoveryResponse detail(Principal p, UUID id) {
    return repository.visibleCard(id, user(p));
  }

  @Transactional
  public DiscoveryResponse confirm(Principal p, UUID id, DiscoveryConfirmationRequest in) {
    if (!TYPES.contains(in.category()))
      throw new ResponseStatusException(BAD_REQUEST, "유형을 확인해 주세요.");
    int changed = repository.confirm(
        id,
        user(p),
        in.category(),
        in.story().strip(),
        in.observedOn(),
        in.isPublic(),
        in.withWhom(),
        in.why());
    if (changed == 1) repository.replaceRooms(id,user(p),in.isPublic(),in.roomIds());
    return repository.ownerCard(id, user(p));
  }

  @Transactional
  public DiscoveryResponse setLike(Principal p, UUID id, boolean liked) {
    repository.setLike(id, user(p), liked);
    return detail(p, id);
  }

  @Transactional
  public void visibility(Principal p, UUID id, DiscoveryVisibilityRequest in) {
    if (repository.visibility(id, user(p), in.isPublic()) == 0) throw missing();
    repository.replaceRooms(id,user(p),in.isPublic(),in.roomIds());
  }

  public List<Long> rooms(Principal p, UUID id) { return repository.rooms(id,user(p)); }
  @Transactional
  public List<DiscoveryRepository.Comment> comments(Principal p,UUID id) { return repository.comments(id,user(p)); }
  @Transactional
  public void comment(Principal p,UUID id,String body) { repository.comment(id,user(p),body); }

  public byte[] video(Principal p, UUID id) {
    return repository.visibleVideo(id, user(p));
  }

  public byte[] photo(Principal p, UUID id) {
    var r = repository.visiblePhoto(id, user(p));
    return r.get("cloud_id") == null
        ? (byte[]) r.get("photo")
        : cloud.read((String) r.get("cloud_id"));
  }

  @Transactional
  public void delete(Principal p, UUID id, boolean draftOnly) {
    repository.delete(id, user(p), draftOnly);
  }

  public CollectionResponse collection(Principal p) {
    var owner = user(p);
    var rows = repository.collection(owner);
    long spotCount = rows.stream().map(DiscoveryResponse::spotId).distinct().count();
    long typeCount = rows.stream().map(DiscoveryResponse::category).distinct().count();
    var badges = new ArrayList<String>();
    if (spotCount > 0) badges.add("FIRST_DISCOVERY");
    if (spotCount >= 2) badges.add("NEW_SPOTS");
    if (typeCount >= 2) badges.add("NEW_TYPES");
    if (rows.stream()
        .collect(
            Collectors.groupingBy(
                DiscoveryResponse::spotId,
                Collectors.mapping(DiscoveryResponse::observedOn, Collectors.toSet())))
        .values()
        .stream()
        .anyMatch(dates -> dates.size() > 1)) badges.add("REVISIT");
    return new CollectionResponse(
        rows, spotCount, typeCount, badges, spots.count(), TYPES.size(), repository.questStamps(owner));
  }

  public ShareCaptionResponse caption(Principal p, UUID id, boolean showPlace) {
    var row = repository.shareableCard(id, user(p));
    String place = showPlace ? row.spotName() : "";
    String fallback = "오늘의 동네 발견을 도감에 남겼어요.";
    String caption =
        ai.shortText(
                "동네 환경 발견을 공유하는 짧은 한국어 캡션. 지명, 인명, 주소, 해시태그 없이 JSON {caption}으로 반환. 발견 유형: "
                    + row.category(),
                "caption",
                120)
            .filter(s -> !s.contains(row.spotName()))
            .orElse(fallback);
    return new ShareCaptionResponse(
        place.isEmpty() ? caption : place + " · " + caption,
        place,
        List.of("#두리번", "#동네탐험"),
        row.photoUrl());
  }
}
