package rema.albaapp.entity.role;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum Role {
    CEO("owner"),      // 외부로는 owner
    ALBA("employee");  // 외부로는 employee

    private final String external;

    Role(String external) { this.external = external; }

    // 응답(JSON 출력) 시 'owner' / 'employee'로 보냄
    @JsonValue
    public String toJson() {
        return external;
    }

    // 요청(JSON 입력) 시 다양한 별칭을 허용 (대소문자/한글 포함)
    @JsonCreator
    public static Role fromJson(String value) {
        if (value == null) return null;
        String v = value.trim().toLowerCase();
        return switch (v) {
            case "owner", "ceo", "boss", "사장" -> CEO;
            case "employee", "alba", "알바", "parttimer", "part-timer" -> ALBA;
            default -> throw new IllegalArgumentException("Unknown role: " + value);
        };
    }
}
