package com.example.storeflow_back.service;

public final class AttendanceLocationRules {
    private AttendanceLocationRules() {}
    public static void validateCoordinates(Double lat, Double lon) {
        if (lat == null || lon == null || !Double.isFinite(lat) || !Double.isFinite(lon)
                || Math.abs(lat) > 90 || Math.abs(lon) > 180)
            throw new IllegalArgumentException("유효한 현재 위치가 필요합니다.");
    }
    public static void requireNearby(Double storeLat, Double storeLon, Double lat, Double lon, Double accuracy) {
        if (storeLat == null || storeLon == null)
            throw new IllegalArgumentException("사장님이 매장 출퇴근 위치를 먼저 설정해야 합니다.");
        validateCoordinates(lat, lon);
        if (accuracy == null || !Double.isFinite(accuracy) || accuracy < 0 || accuracy > 50)
            throw new IllegalArgumentException("위치 오차가 큽니다. 창가나 실외에서 다시 시도해 주세요.");
        double a = Math.pow(Math.sin(Math.toRadians(lat - storeLat) / 2), 2)
                + Math.cos(Math.toRadians(lat)) * Math.cos(Math.toRadians(storeLat))
                * Math.pow(Math.sin(Math.toRadians(lon - storeLon) / 2), 2);
        double distance = 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
        if (distance > 100) throw new IllegalArgumentException("매장에서 100m 이내일 때 출퇴근할 수 있습니다.");
    }
}
