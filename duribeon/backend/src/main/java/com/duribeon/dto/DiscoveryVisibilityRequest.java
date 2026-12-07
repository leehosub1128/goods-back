package com.duribeon.dto;

import jakarta.validation.constraints.NotNull;

public record DiscoveryVisibilityRequest(@NotNull Boolean isPublic, java.util.List<@NotNull Long> roomIds) {}
