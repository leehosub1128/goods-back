package com.duribeon.controller;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class StatusController {
  private final com.duribeon.service.PlaceCatalogService catalog;

  StatusController(com.duribeon.service.PlaceCatalogService catalog) {
    this.catalog = catalog;
  }

  @GetMapping("/health")
  Map<String, String> health() {
    return Map.of("status", "UP");
  }

  @GetMapping("/api/info")
  Map<String, Object> info() {
    return Map.of(
        "service",
        "duribeon-server",
        "status",
        "ready",
        "stage",
        "bootstrap",
        "placeCatalog",
        catalog.status());
  }
}
