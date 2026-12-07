package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import javax.sql.DataSource;

class SchemaMigrationTest extends AbstractIntegrationTest {
    @Autowired @Qualifier("commerceDataSource") DataSource commerce;
    @Autowired @Qualifier("contentDataSource") DataSource content;
    @Test void migrationsCanBeAppliedTwiceWithoutLosingExistingTables() {
        for (int i = 0; i < 2; i++) {
            new ResourceDatabasePopulator(new FileSystemResource("db/migrations/commerce/V20261106__member_token_version.sql")).execute(commerce);
            new ResourceDatabasePopulator(new FileSystemResource("db/migrations/commerce/V20261007__community_and_customization.sql")).execute(commerce);
            new ResourceDatabasePopulator(new FileSystemResource("db/migrations/commerce/V20261028__signup_consent.sql")).execute(commerce);
            new ResourceDatabasePopulator(new FileSystemResource("db/migrations/content/V20261007__design_variants.sql")).execute(content);
        }
        org.assertj.core.api.Assertions.assertThat(memberRepository.count()).isPositive();
    }
}
