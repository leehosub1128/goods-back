package com.duribeon.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import java.util.List;

public record SpotDetailResponse(
    @JsonUnwrapped SpotResponse spot,
    List<DiscoveryResponse> records,
    List<MissionResponse> missions,
    List<PlaceSourceResponse> sources) {}
