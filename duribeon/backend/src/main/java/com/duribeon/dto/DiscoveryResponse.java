package com.duribeon.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDate;
import java.util.UUID;

public record DiscoveryResponse(
    UUID id,
    @JsonProperty("spot_id") long spotId,
    @JsonProperty("spot_name") String spotName,
    String author,
    @JsonProperty("ai_type") String aiType,
    @JsonProperty("ai_description") String aiDescription,
    String category,
    String story,
    @JsonProperty("observed_on") LocalDate observedOn,
    boolean confirmed,
    @JsonProperty("is_public") boolean isPublic,
    @JsonProperty("photo_url") String photoUrl,
    @JsonProperty("video_url") String videoUrl,
    String withWhom,
    String why,
    String observedKind,
    boolean mine,
    long likeCount,
    boolean likedByMe, boolean friends) {}
