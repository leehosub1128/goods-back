package org.kyungmin.goodsboys.content.service;

import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.mock.env.MockEnvironment;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AiImageGenerationQuotaTest {
    private final Clock clock = Clock.fixed(Instant.parse("2026-11-09T12:00:00Z"), ZoneId.of("Asia/Seoul"));

    @Test void dailyQuotaIsAccountScopedAndReleaseIsIdempotent() {
        var quota = new AiImageGenerationQuota(2, 1, 2, clock);
        var first = quota.acquire(1L);
        limited(() -> quota.acquire(1L));
        first.close();
        first.close();
        quota.acquire(1L).close();
        limited(() -> quota.acquire(1L));
        quota.acquire(2L).close();
    }

    @Test void globalRejectionDoesNotConsumeDailyQuota() {
        var quota = new AiImageGenerationQuota(1, 1, 1, clock);
        var first = quota.acquire(1L);
        limited(() -> quota.acquire(2L));
        first.close();
        quota.acquire(2L).close();
        limited(() -> quota.acquire(2L));
    }

    @Test void midnightResetsAttemptsButNotActiveSlots() {
        Clock mutable = mock(Clock.class);
        when(mutable.getZone()).thenReturn(ZoneId.of("Asia/Seoul"));
        when(mutable.instant()).thenReturn(Instant.parse("2026-11-09T14:59:59Z"));
        var quota = new AiImageGenerationQuota(1, 1, 1, mutable);
        var previousDay = quota.acquire(1L);
        when(mutable.instant()).thenReturn(Instant.parse("2026-11-09T15:00:00Z"));
        limited(() -> quota.acquire(1L));
        limited(() -> quota.acquire(2L));
        previousDay.close();
        quota.acquire(1L).close();
        limited(() -> quota.acquire(1L));
    }

    @Test void concurrentAdmissionsCannotExceedAnyLimit() throws Exception {
        assertRace(new AiImageGenerationQuota(3, 20, 20, clock), false, 3);
        assertRace(new AiImageGenerationQuota(20, 2, 20, clock), false, 2);
        assertRace(new AiImageGenerationQuota(20, 20, 4, clock), true, 4);
    }

    private void assertRace(AiImageGenerationQuota quota, boolean distinctAccounts, int expected) throws Exception {
        var start = new CountDownLatch(1);
        var permits = new ArrayList<AiImageGenerationQuota.Permit>();
        try (var executor = Executors.newFixedThreadPool(16)) {
            var results = new ArrayList<Future<AiImageGenerationQuota.Permit>>();
            for (long i = 1; i <= 16; i++) {
                long memberId = distinctAccounts ? i : 1L;
                results.add(executor.submit(() -> {
                    assertTrue(start.await(5, TimeUnit.SECONDS));
                    try {
                        return quota.acquire(memberId);
                    } catch (CustomException exception) {
                        assertEquals(ErrorCode.AI_RATE_LIMITED, exception.getErrorCode());
                        return null;
                    }
                }));
            }
            start.countDown();
            for (var result : results) {
                var permit = result.get(5, TimeUnit.SECONDS);
                if (permit != null) permits.add(permit);
            }
            assertEquals(expected, permits.size());
        } finally {
            permits.forEach(AiImageGenerationQuota.Permit::close);
        }
    }

    @Test void invalidIdentityAndConfigurationFailClosed() {
        var quota = new AiImageGenerationQuota(1, 1, 1, clock);
        for (Long id : new Long[]{null, 0L, -1L}) {
            assertEquals(ErrorCode.UNAUTHENTICATED,
                    assertThrows(CustomException.class, () -> quota.acquire(id)).getErrorCode());
        }
        assertThrows(IllegalArgumentException.class, () -> new AiImageGenerationQuota(0, 1, 1, clock));
        assertThrows(IllegalArgumentException.class, () -> new AiImageGenerationQuota(1, -1, 1, clock));
        assertThrows(IllegalArgumentException.class, () -> new AiImageGenerationQuota(1, 1, 0, clock));
        assertThrows(java.time.DateTimeException.class, () -> new AiImageGenerationQuota(1, 1, 1, "invalid"));
        quota.acquire(1L).close();
    }

    @Test void springBindsConfiguredLimits() {
        try (var context = new AnnotationConfigApplicationContext()) {
            context.setEnvironment(new MockEnvironment()
                    .withProperty("app.ai-generation.daily-limit", "2")
                    .withProperty("app.ai-generation.account-concurrency", "2")
                    .withProperty("app.ai-generation.global-concurrency", "3")
                    .withProperty("app.ai-generation.zone", "UTC"));
            context.register(AiImageGenerationQuota.class);
            context.refresh();
            var quota = context.getBean(AiImageGenerationQuota.class);
            var first = quota.acquire(1L);
            var second = quota.acquire(1L);
            var third = quota.acquire(2L);
            limited(() -> quota.acquire(3L));
            first.close();
            second.close();
            third.close();
            limited(() -> quota.acquire(1L));
        }
    }

    private static void limited(Runnable action) {
        assertEquals(ErrorCode.AI_RATE_LIMITED,
                assertThrows(CustomException.class, action::run).getErrorCode());
    }
}
