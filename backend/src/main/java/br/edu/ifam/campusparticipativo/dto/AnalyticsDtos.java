package br.edu.ifam.campusparticipativo.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AnalyticsDtos {
    private AnalyticsDtos() {}

    public record Occurrence(
            UUID id, String situation, String category, String location, String department,
            String shift, Instant reportedAt, Instant resolvedAt, int confirmations, int denials,
            int totalInteractions, Long resolutionSeconds) {}

    public record Metric(String label, long total) {}

    public record Dashboard(
            List<Occurrence> recentOccurrences,
            List<Metric> bySituation,
            List<Metric> byLocation,
            List<Metric> byHour) {}

    public record MetabaseConfig(boolean enabled, String url, Integer dashboardId) {}
    public record MetabaseToken(String jwt) {}
}
