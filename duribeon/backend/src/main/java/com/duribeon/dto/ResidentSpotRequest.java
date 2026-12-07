package com.duribeon.dto;

import jakarta.validation.constraints.*;

public record ResidentSpotRequest(
    long zoneId,
    @NotBlank @Size(max = 100) String name,
    @NotNull @DecimalMin("-90") @DecimalMax("90") Double latitude,
    @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude) {}
