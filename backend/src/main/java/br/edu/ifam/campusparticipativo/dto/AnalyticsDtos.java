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
    public record ResolutionAverage(String label, long averageSeconds, long total) {}
    public record WeeklyResolution(String week, long averageSeconds, long total) {}
    public record ResolutionStats(Long averageSeconds, Long medianSeconds, long withinDay, long total) {}
    public record OpenBacklog(long total, Long medianAgeSeconds, long olderThanWeek) {}
    public record RecentPage(List<Occurrence> content, long totalElements, int page, int size) {}

    public record Dashboard(
            List<Occurrence> recentOccurrences,
            long recentTotal,
            long totalOccurrences,
            List<Metric> bySituation,
            List<Metric> byLocation,
            List<Metric> byHour,
            List<Metric> byDepartment,
            List<Metric> byShift,
            ResolutionStats resolutionStats,
            List<Metric> resolutionBuckets,
            List<ResolutionAverage> resolutionBySituation,
            List<ResolutionAverage> resolutionByLocation,
            List<WeeklyResolution> resolutionByWeek,
            OpenBacklog openBacklog,
            List<Metric> openedByWeek) {}

    public record MetabaseConfig(boolean enabled, String url, Integer dashboardId, Integer resolvedDashboardId) {}
    public record MetabaseToken(String jwt) {}
}
