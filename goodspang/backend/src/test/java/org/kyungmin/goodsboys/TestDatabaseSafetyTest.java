package org.kyungmin.goodsboys;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class TestDatabaseSafetyTest {
    @Test void refusesDevelopmentDatabaseBeforeSchemaCreation() {
        assertThatThrownBy(() -> TestDatabaseSafetyConfiguration.check("jdbc:postgresql://localhost:5432/goodpang", "goodsboys_test_commerce"))
                .isInstanceOf(IllegalStateException.class);
        assertThatCode(() -> TestDatabaseSafetyConfiguration.check("jdbc:postgresql://postgres:5432/goodsboys_test_commerce", "goodsboys_test_commerce"))
                .doesNotThrowAnyException();
    }
}
