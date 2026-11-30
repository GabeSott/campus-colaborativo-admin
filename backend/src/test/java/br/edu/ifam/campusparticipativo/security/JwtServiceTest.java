package br.edu.ifam.campusparticipativo.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

class JwtServiceTest {
    @Test
    void shouldGenerateAndValidateTokenWithSecurityClaims() {
        JwtService service = new JwtService("test-jwt-secret-with-more-than-32-random-bytes", 15,
                "test-issuer", "test-audience");
        AuthenticatedUser user = new AuthenticatedUser(UUID.randomUUID(), "Admin", "admin@example.org",
                "hash", true, 3, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));

        JwtService.Token token = service.generate(user);

        assertThat(service.isValid(token.value(), user)).isTrue();
        assertThat(service.extractUsername(token.value())).isEqualTo("admin@example.org");
    }
}
