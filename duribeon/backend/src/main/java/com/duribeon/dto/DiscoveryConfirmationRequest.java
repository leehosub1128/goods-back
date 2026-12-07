package com.duribeon.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record DiscoveryConfirmationRequest(
    @NotBlank String category,
    @NotBlank @Size(max = 300) String story,
    @NotNull @PastOrPresent LocalDate observedOn,
    @NotNull Boolean isPublic,
    @Size(max = 80) String withWhom,
    @Size(max = 120) String why, java.util.List<@NotNull Long> roomIds) {}
