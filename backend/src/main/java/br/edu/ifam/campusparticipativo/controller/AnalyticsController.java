package br.edu.ifam.campusparticipativo.controller;

import br.edu.ifam.campusparticipativo.dto.AnalyticsDtos;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.service.AnalyticsService;
import br.edu.ifam.campusparticipativo.service.PowerBiService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {
    private final AnalyticsService analyticsService;
    private final PowerBiService powerBiService;
    public AnalyticsController(AnalyticsService analyticsService, PowerBiService powerBiService) {
        this.analyticsService = analyticsService;
        this.powerBiService = powerBiService;
    }
    @GetMapping("/dashboard")
    public ResponseEntity<AnalyticsDtos.Dashboard> dashboard(
            @RequestParam(defaultValue = "OPEN") OccurrenceStatus status,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit) {
        return ResponseEntity.ok(analyticsService.dashboard(status, limit));
    }
    @GetMapping("/power-bi/config")
    public ResponseEntity<AnalyticsDtos.PowerBiConfig> powerBiConfig() { return ResponseEntity.ok(powerBiService.config()); }
}
