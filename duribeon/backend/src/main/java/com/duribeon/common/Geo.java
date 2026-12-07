package com.duribeon.common;

public final class Geo {
  private Geo() {}

  public static double meters(double lat, double lng, double otherLat, double otherLng) {
    double y = Math.sin(Math.toRadians(otherLat - lat) / 2);
    double x = Math.sin(Math.toRadians(otherLng - lng) / 2);
    double h = y * y + Math.cos(Math.toRadians(lat)) * Math.cos(Math.toRadians(otherLat)) * x * x;
    return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
  }
}
