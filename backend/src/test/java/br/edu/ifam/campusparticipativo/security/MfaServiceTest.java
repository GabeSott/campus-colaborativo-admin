package br.edu.ifam.campusparticipativo.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class MfaServiceTest {
    private final MfaService service = new MfaService(
            "test-encryption-key-with-more-than-32-random-bytes", "Campus Test");

    @Test
    void shouldValidateRfcTotpVectorTruncatedToSixDigits() {
        assertThat(service.verify("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "287082", Instant.ofEpochSecond(59))).isTrue();
        assertThat(service.verify("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", "000000", Instant.ofEpochSecond(59))).isFalse();
    }

    @Test
    void shouldEncryptAndDecryptMfaSecret() {
        String encrypted = service.encrypt("JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP");
        assertThat(encrypted).doesNotContain("JBSWY3DP");
        assertThat(service.decrypt(encrypted)).isEqualTo("JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP");
    }

    @Test
    void shouldGenerateAuthenticatorSetup() {
        MfaService.Setup setup = service.generateSetup("admin@example.org");
        assertThat(service.isValidSecret(setup.secret())).isTrue();
        assertThat(setup.otpAuthUri()).startsWith("otpauth://totp/").contains("secret=" + setup.secret());
    }
}
