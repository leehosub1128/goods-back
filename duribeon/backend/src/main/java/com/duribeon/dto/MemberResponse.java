package com.duribeon.dto;

import java.util.UUID;

public record MemberResponse(
    UUID id, String email, String nickname, String loginId, String realName, String phoneNumber) {}
