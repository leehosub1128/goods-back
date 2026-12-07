package com.duribeon.controller;

import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.NO_CONTENT;

import com.duribeon.dto.CollectionResponse;
import com.duribeon.dto.DiscoveryConfirmationRequest;
import com.duribeon.dto.DiscoveryResponse;
import com.duribeon.dto.DiscoveryVisibilityRequest;
import com.duribeon.dto.ShareCaptionResponse;
import com.duribeon.service.DiscoveryService;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class DiscoveryController {
  private final DiscoveryService service;

  DiscoveryController(DiscoveryService service) {
    this.service = service;
  }

  @PostMapping("/discoveries")
  @ResponseStatus(CREATED)
  DiscoveryResponse draft(
      Principal p,
      @RequestParam long spotId,
      @RequestParam(required = false) MultipartFile photo,
      @RequestParam(required = false) MultipartFile video,
      @RequestParam(required = false) String observedKind,
      @RequestParam(defaultValue = "false") boolean analyze) {
    return service.draft(p, spotId, photo, video, analyze, observedKind);
  }

  @GetMapping("/discoveries/{id}")
  DiscoveryResponse detail(Principal p, @PathVariable UUID id) {
    return service.detail(p, id);
  }

  @PutMapping("/discoveries/{id}/confirm")
  DiscoveryResponse confirm(
      Principal p, @PathVariable UUID id, @Valid @RequestBody DiscoveryConfirmationRequest in) {
    return service.confirm(p, id, in);
  }

  @PutMapping("/discoveries/{id}/like")
  DiscoveryResponse like(Principal p, @PathVariable UUID id, @RequestParam boolean liked) {
    return service.setLike(p, id, liked);
  }

  @PatchMapping("/discoveries/{id}/visibility")
  @ResponseStatus(NO_CONTENT)
  void visibility(
      Principal p, @PathVariable UUID id, @Valid @RequestBody DiscoveryVisibilityRequest in) {
    service.visibility(p, id, in);
  }

  @GetMapping("/discoveries/{id}/rooms")
  java.util.List<Long> rooms(Principal p,@PathVariable UUID id) { return service.rooms(p,id); }
  @GetMapping("/discoveries/{id}/comments")
  java.util.List<com.duribeon.repository.DiscoveryRepository.Comment> comments(Principal p,@PathVariable UUID id) { return service.comments(p,id); }
  record CommentRequest(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=300) String body) {}
  @PostMapping("/discoveries/{id}/comments")
  @ResponseStatus(CREATED)
  void comment(Principal p,@PathVariable UUID id,@Valid @RequestBody CommentRequest in) { service.comment(p,id,in.body()); }

  @GetMapping("/discoveries/{id}/photo")
  ResponseEntity<byte[]> photo(Principal p, @PathVariable UUID id) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .contentType(MediaType.IMAGE_JPEG)
        .body(service.photo(p, id));
  }

  @GetMapping("/discoveries/{id}/video")
  ResponseEntity<org.springframework.core.io.Resource> video(Principal p, @PathVariable UUID id) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .contentType(MediaType.parseMediaType("video/mp4"))
        .body(new org.springframework.core.io.ByteArrayResource(service.video(p, id)));
  }

  @DeleteMapping("/discoveries/{id}")
  @ResponseStatus(NO_CONTENT)
  void delete(
      Principal p, @PathVariable UUID id, @RequestParam(defaultValue = "false") boolean draftOnly) {
    service.delete(p, id, draftOnly);
  }

  @GetMapping("/me/collection")
  CollectionResponse collection(Principal p) {
    return service.collection(p);
  }

  @PostMapping("/discoveries/{id}/share-caption")
  ShareCaptionResponse caption(
      Principal p, @PathVariable UUID id, @RequestParam(defaultValue = "false") boolean showPlace) {
    return service.caption(p, id, showPlace);
  }
}
