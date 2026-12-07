package com.duribeon.config;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.Profiles;

public class DemoSigningKey implements ApplicationContextInitializer<ConfigurableApplicationContext> {
  @Override
  public void initialize(ConfigurableApplicationContext context) {
    var environment = context.getEnvironment();
    if (environment.acceptsProfiles(Profiles.of("demo"))) {
      byte[] bytes = new byte[48];
      new SecureRandom().nextBytes(bytes);
      environment.getPropertySources().addFirst(new MapPropertySource(
          "demo-signing-key", Map.of("JWT_SECRET", Base64.getEncoder().encodeToString(bytes))));
    }
  }
}
