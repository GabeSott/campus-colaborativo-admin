package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.AnalyticsDtos;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class MetabaseService {
    private final String url;
    private final Integer dashboardId;
    private final Integer resolvedDashboardId;
    private final SecretKey key;

    public MetabaseService(@Value("${app.metabase.url:}") String url,
                           @Value("${app.metabase.dashboard-id:}") String dashboardId,
                           @Value("${app.metabase.resolved-dashboard-id:}") String resolvedDashboardId,
                           @Value("${app.metabase.embedding-secret:}") String secret) {
        this.url = url.strip().replaceAll("/+$", "");
        if (!this.url.isBlank() && !this.url.matches("https://[A-Za-z0-9.-]+(?::[0-9]{1,5})?")
                && !this.url.matches("http://localhost:[0-9]{1,5}")) {
            throw new IllegalStateException("METABASE_URL deve ser uma origem HTTPS ou localhost para desenvolvimento");
        }
        this.dashboardId = parseId(dashboardId, "METABASE_DASHBOARD_ID");
        this.resolvedDashboardId = parseId(resolvedDashboardId, "METABASE_RESOLVED_DASHBOARD_ID");
        if (!secret.isBlank() && (secret.getBytes(StandardCharsets.UTF_8).length < 32
                || secret.toLowerCase().contains("substitua"))) {
            throw new IllegalStateException("METABASE_EMBEDDING_SECRET deve ter ao menos 32 bytes");
        }
        this.key = secret.isBlank() ? null : Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public AnalyticsDtos.MetabaseConfig config() {
        boolean enabled = !url.isBlank() && dashboardId != null && key != null;
        return new AnalyticsDtos.MetabaseConfig(enabled, enabled ? url : null, enabled ? dashboardId : null,
                enabled ? resolvedDashboardId : null);
    }

    public AnalyticsDtos.MetabaseToken token(OccurrenceStatus status, int days) {
        if (!config().enabled()) throw new IllegalStateException("Metabase não está configurado");
        Integer selectedDashboardId = status == OccurrenceStatus.RESOLVED ? resolvedDashboardId : dashboardId;
        if (selectedDashboardId == null) throw new IllegalStateException("Dashboard de resoluções não está configurado");
        Instant now = Instant.now();
        String jwt = Jwts.builder()
                .claim("resource", Map.of("dashboard", selectedDashboardId))
                .claim("params", Map.of("days", days))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(600)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
        return new AnalyticsDtos.MetabaseToken(jwt);
    }

    private Integer parseId(String value, String name) {
        try {
            Integer id = value.isBlank() ? null : Integer.valueOf(value);
            if (id != null && id < 1) throw new IllegalStateException(name + " deve ser positivo");
            return id;
        } catch (NumberFormatException exception) {
            throw new IllegalStateException(name + " deve ser numérico", exception);
        }
    }
}
