package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

/**
 * Regression test for a schema-drift bug found 2026-08-27: a stale "uk_members_phone"
 * unique constraint (removed from the entity but never dropped from the DB, since this
 * project has no migration tool and only uses ddl-auto: update) made the SECOND member
 * who signs up with a blank phone number fail with a 500. This test fails again if that
 * constraint ever reappears in an environment's DB.
 */
class MemberSignupTest extends AbstractIntegrationTest {

    private final List<Long> createdMemberIds = new ArrayList<>();

    @Test
    void twoMembersCanSignUpWithBlankPhone() throws Exception {
        AbstractIntegrationTest.TestAccount first = signUpAndLogin();
        createdMemberIds.add(first.memberId());

        AbstractIntegrationTest.TestAccount second = signUpAndLogin();
        createdMemberIds.add(second.memberId());
    }

    @AfterEach
    void cleanup() {
        createdMemberIds.forEach(this::deleteAccount);
        createdMemberIds.clear();
    }
}
