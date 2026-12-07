package com.duribeon.dto;

public record TokenResponse(String accessToken, String refreshToken, int expiresIn) {}
