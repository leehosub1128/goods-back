package com.duribeon.dto;

public record PlaceSourceResponse(
    String source,
    String externalId,
    String sourceName,
    String address,
    String category,
    String facilities,
    String sourceUpdated,
    String image) {}
