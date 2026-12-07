package com.duribeon.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public record MissionResponse(
    long id,
    @JsonProperty("zone_id") long zoneId,
    String title,
    List<Requirement> requirements,
    int progress,
    int target,
    boolean complete) {
  public record Requirement(String category, int target, long records) {}
}
