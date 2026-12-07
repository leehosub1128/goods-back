package org.kyungmin.goodsboys;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
@org.springframework.test.context.ActiveProfiles("test")
@org.springframework.context.annotation.Import(TestDatabaseSafetyConfiguration.class)
class GoodsboysApplicationTests {

    @Test
    void contextLoads() {
    }

}
