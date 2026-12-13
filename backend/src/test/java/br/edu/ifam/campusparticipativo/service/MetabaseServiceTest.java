package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class MetabaseServiceTest {
    private static final String SECRET = "metabase-test-secret-with-32-or-more-bytes";

    @Test
    void signsOnlyConfiguredDashboard() {
        MetabaseService service = new MetabaseService("https://bi.example.org:3001", "42", "43", SECRET);
        String jwt = service.token(OccurrenceStatus.RESOLVED, 30).jwt();
        var claims = Jwts.parser()
                .verifyWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)))
                .build().parseSignedClaims(jwt).getPayload();

        assertThat(claims.get("resource")).isEqualTo(java.util.Map.of("dashboard", 43));
        assertThat(claims.get("params")).isEqualTo(java.util.Map.of("days", 30));
        assertThat(claims.getExpiration().getTime() - claims.getIssuedAt().getTime()).isEqualTo(600_000);
    }

    @Test
    void usesMetabaseCompatibleAlgorithmForLongSecret() {
        String longSecret = "0123456789abcdef".repeat(4);
        String jwt = new MetabaseService("http://localhost:3000", "4", "5", longSecret)
                .token(OccurrenceStatus.OPEN, 0).jwt();

        assertThat(new String(java.util.Base64.getUrlDecoder().decode(jwt.split("\\.")[0]), StandardCharsets.UTF_8))
                .contains("\"alg\":\"HS256\"");
        assertThat(Jwts.parser()
                .verifyWith(Keys.hmacShaKeyFor(longSecret.getBytes(StandardCharsets.UTF_8)))
                .build().parseSignedClaims(jwt).getPayload().get("resource"))
                .isEqualTo(java.util.Map.of("dashboard", 4));
    }

    @Test
    void doesNotIssueTokenUntilConfigured() {
        MetabaseService service = new MetabaseService("", "", "", "");
        assertThat(service.config().enabled()).isFalse();
        assertThatThrownBy(() -> service.token(OccurrenceStatus.OPEN, 0)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void rejectsUntrustedOrigins() {
        assertThatThrownBy(() -> new MetabaseService("http://evil.example.org", "42", "43", SECRET))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void requiresSeparateResolvedDashboard() {
        MetabaseService service = new MetabaseService("http://localhost:3000", "42", "", SECRET);
        assertThat(service.config().enabled()).isFalse();
        assertThat(service.config().resolvedDashboardId()).isNull();
        assertThatThrownBy(() -> service.token(OccurrenceStatus.OPEN, 0)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> service.token(OccurrenceStatus.RESOLVED, 0)).isInstanceOf(IllegalStateException.class);
    }
}
