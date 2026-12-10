package br.edu.ifam.campusparticipativo.controller;

import br.edu.ifam.campusparticipativo.dto.AnalyticsDtos;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.service.AnalyticsService;
import br.edu.ifam.campusparticipativo.service.MetabaseService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/analytics")
public class AnalyticsController {
    private final AnalyticsService analyticsService;
    private final MetabaseService metabaseService;
    public AnalyticsController(AnalyticsService analyticsService, MetabaseService metabaseService) {
        this.analyticsService = analyticsService;
        this.metabaseService = metabaseService;
    }
    @GetMapping("/dashboard")
    public ResponseEntity<AnalyticsDtos.Dashboard> dashboard(
            @RequestParam(defaultValue = "OPEN") OccurrenceStatus status,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit,
            @RequestParam(defaultValue = "0") @Min(0) @Max(3650) int days) {
        return ResponseEntity.ok(analyticsService.dashboard(status, limit, days));
    }
    @GetMapping("/recent")
    public ResponseEntity<AnalyticsDtos.RecentPage> recent(
            @RequestParam(defaultValue = "OPEN") OccurrenceStatus status,
            @RequestParam(defaultValue = "0") @Min(0) @Max(10000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "0") @Min(0) @Max(3650) int days) {
        return ResponseEntity.ok(analyticsService.recent(status, page, size, days));
    }
    @GetMapping("/metabase/config")
    public ResponseEntity<AnalyticsDtos.MetabaseConfig> metabaseConfig() { return ResponseEntity.ok(metabaseService.config()); }
    @PostMapping("/metabase/token")
    public ResponseEntity<AnalyticsDtos.MetabaseToken> metabaseToken(
            @RequestParam(defaultValue = "OPEN") OccurrenceStatus status,
            @RequestParam(defaultValue = "0") @Min(0) @Max(3650) int days) {
        return ResponseEntity.ok(metabaseService.token(status, days));
    }
}
