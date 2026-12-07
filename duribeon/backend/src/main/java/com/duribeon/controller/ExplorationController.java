package com.duribeon.controller;

import static org.springframework.http.HttpStatus.NO_CONTENT;

import com.duribeon.dto.ResidentSpotRequest;
import com.duribeon.dto.ResolvedSpotResponse;
import com.duribeon.dto.SpotDetailResponse;
import com.duribeon.dto.SpotResponse;
import com.duribeon.dto.ZoneResponse;
import com.duribeon.service.ExplorationService;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ExplorationController {
  private final ExplorationService service;

  ExplorationController(ExplorationService service) {
    this.service = service;
  }

  @PostMapping("/spots/resolve")
  ResolvedSpotResponse resolve(@Valid @RequestBody ResidentSpotRequest input) {
    return service.resolve(input);
  }

  @GetMapping("/spots")
  List<SpotResponse> spots(Principal p) {
    return service.spots(p);
  }

  @GetMapping("/spots/{id}")
  SpotDetailResponse spot(Principal p, @PathVariable long id) {
    return service.spot(p, id);
  }

  @PutMapping("/spots/{id}/visit")
  @ResponseStatus(NO_CONTENT)
  void visit(Principal p, @PathVariable long id) {
    service.visit(p, id);
  }

  @GetMapping("/zones")
  List<ZoneResponse> zones() {
    return service.zones();
  }
}
