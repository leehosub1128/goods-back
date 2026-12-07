package com.duribeon.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.constraints.*;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record FriendGroup(
    long id,
    String name,
    String inviteCode,
    int memberCount,
    int recordCount,
    String coverPhotoUrl,
    OffsetDateTime updatedAt) {
  public record Create(@NotBlank @Size(max = 30) String name) {
    public Create {
      if (name != null) name = name.strip();
    }
  }

  public record Join(@NotBlank @Pattern(regexp = "[A-Za-z0-9]{6}") String inviteCode) {
    public Join {
      if (inviteCode != null) inviteCode = inviteCode.strip();
    }
  }

  public record Resident(UUID id, String nickname, String role, OffsetDateTime joinedAt) {}

  public record Detail(@JsonUnwrapped FriendGroup group, List<Resident> members, List<?> records) {}
}
