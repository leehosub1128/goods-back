package com.duribeon.common;

import static org.springframework.http.HttpStatus.NOT_FOUND;

import java.security.Principal;
import java.util.UUID;
import org.springframework.web.server.ResponseStatusException;

public final class Access {
  private Access() {}

  public static UUID user(Principal p) {
    return UUID.fromString(p.getName());
  }

  public static ResponseStatusException missing() {
    return new ResponseStatusException(NOT_FOUND, "기록이나 장소를 찾을 수 없습니다.");
  }
}
