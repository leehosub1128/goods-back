package com.duribeon.dto;

public record CatalogPlace(
    String source,
    String externalId,
    long zoneId,
    String name,
    String address,
    double latitude,
    double longitude,
    String kind,
    String facilities,
    String updated,
    String image,
    String thumbnail) {

  // Loose sanity bounds include the offshore islands of Ansan (including Pungdo).
  public boolean hasLocalCoordinates() {
    return latitude >= 36.9 && latitude <= 37.45 && longitude >= 126.25 && longitude <= 127.0;
  }

  public static boolean inKorea(double latitude, double longitude) {
    return latitude >= 33 && latitude <= 38.65 && longitude >= 124.5 && longitude <= 132;
  }

  // Keep city/district names distinct even where two cities both have a 중구.
  public String districtName() {
    String[] words = address.strip().split("\\s+");
    if (words[0].equals("세종특별자치시")) return words[0];
    if (words.length < 2 || !words[1].matches(".+[시군구]")) return "";
    if (words.length > 2 && words[1].endsWith("시") && words[2].matches(".+구")) {
      if (words[1].equals("안산시")) return words[1] + " " + words[2];
      return words[0] + " " + words[1] + " " + words[2];
    }
    return words[0] + " " + words[1];
  }
}
