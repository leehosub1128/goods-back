package com.duribeon.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record SpotResponse(
    long id,
    @JsonProperty("zone_id") long zoneId,
    String name,
    String description,
    double latitude,
    double longitude,
    String status,
    @JsonProperty("public_count") long publicCount) {}
