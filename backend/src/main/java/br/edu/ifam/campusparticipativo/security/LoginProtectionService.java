package br.edu.ifam.campusparticipativo.security;

import br.edu.ifam.campusparticipativo.exception.TooManyRequestsException;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class LoginProtectionService {
    private final ConcurrentHashMap<String, AttemptState> attempts = new ConcurrentHashMap<>();
    private final int accountLimit;
    private final int ipLimit;
    private final Duration window;
    private final Duration lockDuration;

    public LoginProtectionService(
            @Value("${app.login-protection.account-attempts:5}") int accountLimit,
            @Value("${app.login-protection.ip-attempts:20}") int ipLimit,
            @Value("${app.login-protection.window-minutes:15}") long windowMinutes,
            @Value("${app.login-protection.lock-minutes:15}") long lockMinutes) {
        this.accountLimit = accountLimit;
        this.ipLimit = ipLimit;
        this.window = Duration.ofMinutes(windowMinutes);
        this.lockDuration = Duration.ofMinutes(lockMinutes);
    }

    public void checkAllowed(String email, String ipAddress) {
        check("account:" + email, accountLimit);
        check("ip:" + ipAddress, ipLimit);
    }

    public void recordFailure(String email, String ipAddress) {
        fail("account:" + email, accountLimit);
        fail("ip:" + ipAddress, ipLimit);
    }

    public void recordSuccess(String email) {
        attempts.remove("account:" + email);
    }

    @Scheduled(fixedDelayString = "${app.login-protection.cleanup-ms:900000}")
    public void cleanupExpired() {
        cleanupExpired(Instant.now());
    }

    void cleanupExpired(Instant now) {
        attempts.forEach((key, state) -> {
            synchronized (state) {
                if (state.firstFailureAt.plus(window).isBefore(now)
                        && (state.nextAllowedAt == null || !state.nextAllowedAt.isAfter(now))
                        && (state.lockedUntil == null || !state.lockedUntil.isAfter(now))) {
                    attempts.remove(key, state);
                }
            }
        });
    }

    int trackedKeys() { return attempts.size(); }

    private void check(String key, int limit) {
        AttemptState state = attempts.get(key);
        if (state == null) return;
        synchronized (state) {
            Instant now = Instant.now();
            state.resetIfExpired(now, window);
            Instant blockedUntil = state.lockedUntil != null ? state.lockedUntil : state.nextAllowedAt;
            if (blockedUntil != null && blockedUntil.isAfter(now)) {
                throw new TooManyRequestsException(Duration.between(now, blockedUntil).toSeconds() + 1);
            }
            if (state.failures >= limit) {
                state.lockedUntil = now.plus(lockDuration);
                throw new TooManyRequestsException(lockDuration.toSeconds());
            }
        }
    }

    private void fail(String key, int limit) {
        AttemptState state = attempts.computeIfAbsent(key, ignored -> new AttemptState());
        synchronized (state) {
            Instant now = Instant.now();
            state.resetIfExpired(now, window);
            state.failures++;
            if (state.failures >= limit) {
                state.lockedUntil = now.plus(lockDuration);
            } else {
                long delaySeconds = Math.min(60, 1L << Math.min(6, state.failures - 1));
                state.nextAllowedAt = now.plusSeconds(delaySeconds);
            }
        }
    }

    private static final class AttemptState {
        private int failures;
        private Instant firstFailureAt;
        private Instant nextAllowedAt;
        private Instant lockedUntil;

        private AttemptState() { firstFailureAt = Instant.now(); }

        private void resetIfExpired(Instant now, Duration window) {
            if (firstFailureAt.plus(window).isBefore(now) && (lockedUntil == null || lockedUntil.isBefore(now))) {
                failures = 0;
                firstFailureAt = now;
                nextAllowedAt = null;
                lockedUntil = null;
            }
        }
    }
}
