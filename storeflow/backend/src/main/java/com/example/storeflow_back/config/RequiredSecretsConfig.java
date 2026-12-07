package com.example.storeflow_back.config;

import org.springframework.beans.factory.BeanInitializationException;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

@Configuration
public class RequiredSecretsConfig {

    @Bean
    static BeanFactoryPostProcessor requireEnvironmentSecrets(Environment environment) {
        return beanFactory -> {
            require(environment, "jwt.secret", "JWT_SECRET");
            require(environment, "spring.datasource.password", "SPRING_DATASOURCE_PASSWORD");
            require(environment, "webpush.vapid.private-key", "VAPID_PRIVATE_KEY");
        };
    }

    private static void require(Environment environment, String property, String environmentVariable) {
        if (environment.getProperty(property) == null || environment.getProperty(property).isBlank()) {
            throw new BeanInitializationException(
                    "Missing required environment variable: " + environmentVariable
            );
        }
    }
}
