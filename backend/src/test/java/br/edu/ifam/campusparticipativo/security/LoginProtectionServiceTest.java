package br.edu.ifam.campusparticipativo.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.edu.ifam.campusparticipativo.exception.TooManyRequestsException;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class LoginProtectionServiceTest {
    @Test
    void shouldApplyProgressiveDelayAfterFailure() {
        LoginProtectionService service = new LoginProtectionService(5, 20, 15, 15);
        service.recordFailure("admin@example.org", "127.0.0.1");

        assertThatThrownBy(() -> service.checkAllowed("admin@example.org", "127.0.0.1"))
                .isInstanceOf(TooManyRequestsException.class);
    }

    @Test
    void shouldClearAccountStateAfterSuccess() {
        LoginProtectionService service = new LoginProtectionService(5, 20, 15, 15);
        service.recordFailure("admin@example.org", "127.0.0.1");
        service.recordSuccess("admin@example.org");

        // O estado do IP permanece para impedir que um login válido limpe um ataque distribuído.
        assertThatThrownBy(() -> service.checkAllowed("admin@example.org", "127.0.0.1"))
                .isInstanceOf(TooManyRequestsException.class);
    }

    @Test
    void shouldDiscardExpiredEmailAndIpKeys() {
        LoginProtectionService service = new LoginProtectionService(5, 20, 15, 15);
        service.recordFailure("unknown@example.org", "127.0.0.1");

        assertThat(service.trackedKeys()).isEqualTo(2);
        service.cleanupExpired(Instant.now().plusSeconds(31 * 60));
        assertThat(service.trackedKeys()).isZero();
    }

    @Test
    void shouldKeepActiveLockDuringCleanup() {
        LoginProtectionService service = new LoginProtectionService(1, 1, 0, 15);
        service.recordFailure("unknown@example.org", "127.0.0.1");

        service.cleanupExpired(Instant.now().plusSeconds(60));

        assertThat(service.trackedKeys()).isEqualTo(2);
        assertThatThrownBy(() -> service.checkAllowed("unknown@example.org", "127.0.0.1"))
                .isInstanceOf(TooManyRequestsException.class);
    }
}
