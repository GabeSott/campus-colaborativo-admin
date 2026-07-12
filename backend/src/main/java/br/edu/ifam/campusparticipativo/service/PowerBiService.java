package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.AnalyticsDtos;
import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class PowerBiService {
    private final String reportId;
    private final String embedUrl;

    public PowerBiService(@Value("${app.power-bi.report-id}") String reportId,
                          @Value("${app.power-bi.embed-url}") String embedUrl) {
        this.reportId = reportId.trim();
        this.embedUrl = validate(embedUrl.trim());
    }

    public AnalyticsDtos.PowerBiConfig config() {
        boolean enabled = !reportId.isBlank() && !embedUrl.isBlank();
        return new AnalyticsDtos.PowerBiConfig(enabled, enabled ? reportId : null, enabled ? embedUrl : null);
    }

    private String validate(String value) {
        if (value.isBlank()) return value;
        URI uri;
        try {
            uri = URI.create(value);
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException("POWER_BI_EMBED_URL inválida", exception);
        }
        String host = uri.getHost();
        if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null
                || !(host.equalsIgnoreCase("app.powerbi.com") || host.toLowerCase().endsWith(".powerbi.com"))) {
            throw new IllegalStateException("POWER_BI_EMBED_URL deve usar HTTPS em um domínio powerbi.com");
        }
        return value;
    }
}
