package com.duribeon.controller;

import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.NO_CONTENT;

import com.duribeon.dto.IdResponse;
import com.duribeon.dto.MissionRequest;
import com.duribeon.dto.SpotRequest;
import com.duribeon.service.AdminService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin")
public class AdminController {
  private final AdminService service;

  AdminController(AdminService service) {
    this.service = service;
  }

  @PostMapping("/spots")
  @ResponseStatus(CREATED)
  IdResponse createSpot(@Valid @RequestBody SpotRequest s) {
    return service.createSpot(s);
  }

  @PutMapping("/spots/{id}")
  @ResponseStatus(NO_CONTENT)
  void updateSpot(@PathVariable long id, @Valid @RequestBody SpotRequest s) {
    service.updateSpot(id, s);
  }

  @PostMapping("/missions")
  @ResponseStatus(CREATED)
  IdResponse createMission(@Valid @RequestBody MissionRequest m) {
    return service.createMission(m);
  }

  @PutMapping("/missions/{id}")
  @ResponseStatus(NO_CONTENT)
  void updateMission(@PathVariable long id, @Valid @RequestBody MissionRequest m) {
    service.updateMission(id, m);
  }

  @PutMapping("/discoveries/{id}/hidden")
  @ResponseStatus(NO_CONTENT)
  void moderate(@PathVariable UUID id, @RequestParam boolean hidden) {
    service.moderate(id, hidden);
  }
}
