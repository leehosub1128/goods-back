package com.duribeon.controller;

import com.duribeon.dto.MissionHintResponse;
import com.duribeon.dto.MissionResponse;
import com.duribeon.service.MissionService;
import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MissionController {
  private final MissionService service;

  MissionController(MissionService service) {
    this.service = service;
  }

  @GetMapping("/missions")
  List<MissionResponse> missions(@RequestParam(required = false) Long zoneId) {
    return service.missions(zoneId);
  }

  @PostMapping("/missions/{id}/hint")
  MissionHintResponse hint(@PathVariable long id, Principal p) {
    return service.hint(id, p);
  }
}
