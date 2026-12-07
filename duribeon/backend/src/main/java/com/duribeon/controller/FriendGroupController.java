package com.duribeon.controller;

import static com.duribeon.common.Access.user;

import com.duribeon.dto.FriendGroup;
import com.duribeon.service.FriendGroupService;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/groups")
@RequiredArgsConstructor
public class FriendGroupController {
  private final FriendGroupService groups;

  @GetMapping
  List<FriendGroup> list(Principal principal) {
    return groups.list(user(principal));
  }

  @GetMapping("/{id}")
  FriendGroup.Detail detail(Principal principal, @PathVariable long id) {
    return groups.detail(user(principal), id);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  FriendGroup create(Principal principal, @Valid @RequestBody FriendGroup.Create input) {
    return groups.create(user(principal), input.name());
  }

  @PostMapping("/join")
  FriendGroup join(Principal principal, @Valid @RequestBody FriendGroup.Join input) {
    return groups
        .join(user(principal), input.inviteCode().toUpperCase(Locale.ROOT))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "초대 코드를 확인해 주세요."));
  }
}
