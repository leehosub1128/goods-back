package com.duribeon.dto;

import java.util.List;

public record ShareCaptionResponse(
    String caption, String placeName, List<String> hashtags, String photoUrl) {}
