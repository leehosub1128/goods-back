package com.duribeon.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;

public record MissionRequest(
    long zoneId,
    @NotBlank @Size(max = 150) String title,
    @NotEmpty Map<String, @NotNull @Min(1) @Max(10000) Integer> requirements) {}
