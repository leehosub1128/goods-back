package com.duribeon.dto;

import java.util.List;

public record RouteResponse(
    List<Keyword> keywords,
    int recordCount,
    List<Stop> stops,
    int distanceM,
    int estimatedMinutes,
    String source,
    String reason) {
  public record Keyword(String keyword, int count) {}

  public record Stop(
      long spotId,
      String name,
      double latitude,
      double longitude,
      List<String> matchedKeywords,
      int legDistanceM) {}
}
