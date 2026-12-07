package com.duribeon.dto;

import java.util.List;

public record ZoneResponse(long id, String name, List<CategoryCount> counts, String message) {
  public record CategoryCount(String category, long records) {}
}
