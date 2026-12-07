package com.duribeon.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.boot.validation.autoconfigure.ValidationConfigurationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ValidationConfig {
  @Bean
  ValidationConfigurationCustomizer observationDateClock() {
    Clock clock = Clock.system(ZoneId.of("Asia/Seoul"));
    return config -> config.clockProvider(() -> clock);
  }
}
