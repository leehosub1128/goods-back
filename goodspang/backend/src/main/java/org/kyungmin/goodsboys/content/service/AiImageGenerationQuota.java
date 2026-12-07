package org.kyungmin.goodsboys.content.service;

import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;

@Component
public class AiImageGenerationQuota {
    private final int dailyLimit;
    private final int accountConcurrency;
    private final int globalConcurrency;
    private final Clock clock;
    private final Map<Long, Integer> attempts = new HashMap<>();
    private final Map<Long, Integer> active = new HashMap<>();
    private LocalDate day;
    private int inFlight;

    @Autowired
    public AiImageGenerationQuota(
            @Value("${app.ai-generation.daily-limit:10}") int dailyLimit,
            @Value("${app.ai-generation.account-concurrency:1}") int accountConcurrency,
            @Value("${app.ai-generation.global-concurrency:4}") int globalConcurrency,
            @Value("${app.ai-generation.zone:Asia/Seoul}") String zone) {
        this(dailyLimit, accountConcurrency, globalConcurrency, Clock.system(ZoneId.of(zone)));
    }

    AiImageGenerationQuota(int dailyLimit, int accountConcurrency, int globalConcurrency, Clock clock) {
        if (dailyLimit <= 0 || accountConcurrency <= 0 || globalConcurrency <= 0) {
            throw new IllegalArgumentException("AI generation limits must be positive");
        }
        this.dailyLimit = dailyLimit;
        this.accountConcurrency = accountConcurrency;
        this.globalConcurrency = globalConcurrency;
        this.clock = clock;
        this.day = LocalDate.now(clock);
    }

    // shortcut: process-local counters reset on restart; use shared atomic storage before scaling out.
    public synchronized Permit acquire(Long memberId) {
        if (memberId == null || memberId <= 0) {
            throw new CustomException(ErrorCode.UNAUTHENTICATED);
        }
        LocalDate today = LocalDate.now(clock);
        if (today.isAfter(day)) {
            attempts.clear();
            day = today;
        }
        int used = attempts.getOrDefault(memberId, 0);
        int running = active.getOrDefault(memberId, 0);
        if (used >= dailyLimit || running >= accountConcurrency || inFlight >= globalConcurrency) {
            throw new CustomException(ErrorCode.AI_RATE_LIMITED);
        }
        attempts.put(memberId, used + 1);
        active.put(memberId, running + 1);
        inFlight++;
        return new Permit(memberId);
    }

    public final class Permit implements AutoCloseable {
        private final Long memberId;
        private boolean closed;

        private Permit(Long memberId) {
            this.memberId = memberId;
        }

        @Override
        public void close() {
            synchronized (AiImageGenerationQuota.this) {
                if (closed) return;
                closed = true;
                int remaining = active.get(memberId) - 1;
                if (remaining == 0) active.remove(memberId);
                else active.put(memberId, remaining);
                inFlight--;
            }
        }
    }
}
