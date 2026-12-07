package com.example.storeflow_back.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.BeanInitializationException;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

class RequiredSecretsConfigTests {

    @Test
    void resolvedSecretPropertiesAreAccepted() {
        var environment = new MockEnvironment()
                .withProperty("jwt.secret", "test-jwt-secret")
                .withProperty("spring.datasource.password", "test-database-password")
                .withProperty("webpush.vapid.private-key", "test-vapid-private-key");

        assertDoesNotThrow(() -> RequiredSecretsConfig.requireEnvironmentSecrets(environment)
                .postProcessBeanFactory(new DefaultListableBeanFactory()));
    }

    @Test
    void missingJwtSecretKeepsEnvironmentVariableErrorContract() {
        var environment = new MockEnvironment()
                .withProperty("spring.datasource.password", "test-database-password")
                .withProperty("webpush.vapid.private-key", "test-vapid-private-key");

        assertThatThrownBy(() -> RequiredSecretsConfig.requireEnvironmentSecrets(environment)
                .postProcessBeanFactory(new DefaultListableBeanFactory()))
                .isInstanceOf(BeanInitializationException.class)
                .hasMessageContaining("JWT_SECRET");
    }

    @Test
    void missingDatabasePasswordKeepsEnvironmentVariableErrorContract() {
        var environment = new MockEnvironment()
                .withProperty("jwt.secret", "test-jwt-secret")
                .withProperty("webpush.vapid.private-key", "test-vapid-private-key");

        assertThatThrownBy(() -> RequiredSecretsConfig.requireEnvironmentSecrets(environment)
                .postProcessBeanFactory(new DefaultListableBeanFactory()))
                .isInstanceOf(BeanInitializationException.class)
                .hasMessageContaining("SPRING_DATASOURCE_PASSWORD");
    }

    @Test
    void missingVapidPrivateKeyKeepsEnvironmentVariableErrorContract() {
        var environment = new MockEnvironment()
                .withProperty("jwt.secret", "test-jwt-secret")
                .withProperty("spring.datasource.password", "test-database-password");

        assertThatThrownBy(() -> RequiredSecretsConfig.requireEnvironmentSecrets(environment)
                .postProcessBeanFactory(new DefaultListableBeanFactory()))
                .isInstanceOf(BeanInitializationException.class)
                .hasMessageContaining("VAPID_PRIVATE_KEY");
    }
}
