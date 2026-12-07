package com.duribeon.dto;

import java.util.List;

public record PublicPlace(
    String contentId,
    long spotId,
    String type,
    String typeLabel,
    String title,
    String address,
    double latitude,
    double longitude,
    Long distanceM,
    String image,
    String thumbnail) {
  public PublicPlace withDistance(long meters) {
    return new PublicPlace(
        contentId, spotId, type, typeLabel, title, address, latitude, longitude, meters, image, thumbnail);
  }

  public record Detail(
      PublicPlace place,
      String overview,
      String tel,
      String homepage,
      String useTime,
      String restDate,
      List<String> images,
      String source) {}

  public record Step(String kind, String label) {}

  public record Mission(
      String id,
      String title,
      String description,
      String reward,
      PublicPlace place,
      List<Step> steps) {}
}
