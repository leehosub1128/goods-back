package com.duribeon.controller;

import com.duribeon.common.Access;
import com.duribeon.dto.RouteRequest;
import com.duribeon.dto.RouteResponse;
import com.duribeon.service.RouteService;
import jakarta.validation.Valid;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class RouteController {
  private final RouteService routes;

  @PostMapping("/me/routes/recommend")
  RouteResponse recommend(Principal principal, @Valid @RequestBody RouteRequest request) {
    return routes.recommend(Access.user(principal), request);
  }
}
