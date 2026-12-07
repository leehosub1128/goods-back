package com.duribeon.dto;

import java.util.List;
import java.util.Map;

public record CollectionResponse(
    List<DiscoveryResponse> cards,
    long spotCount,
    long typeCount,
    List<String> badges,
    long totalSpots,
    int totalTypes,
    Map<String, String> questStamps) {}
