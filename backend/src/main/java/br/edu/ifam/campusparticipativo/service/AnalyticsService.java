package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.AnalyticsDtos;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.repository.OccurrenceRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalyticsService {
    private final OccurrenceRepository repository;

    public AnalyticsService(OccurrenceRepository repository) { this.repository = repository; }

    @Transactional(readOnly = true)
    public AnalyticsDtos.Dashboard dashboard(OccurrenceStatus status, int limit, int days) {
        Instant asOf = Instant.now();
        Instant cutoff = cutoff(days, asOf);
        AnalyticsDtos.RecentPage recent = recent(status, cutoff, 0, limit);
        AnalyticsDtos.ResolutionStats resolutionStats = null;
        List<AnalyticsDtos.Metric> resolutionBuckets = List.of();
        List<AnalyticsDtos.ResolutionAverage> resolutionBySituation = List.of();
        List<AnalyticsDtos.ResolutionAverage> resolutionByLocation = List.of();
        List<AnalyticsDtos.WeeklyResolution> resolutionByWeek = List.of();
        AnalyticsDtos.OpenBacklog openBacklog = null;
        List<AnalyticsDtos.Metric> openedByWeek = List.of();
        if (status == OccurrenceStatus.RESOLVED) {
            var summary = repository.resolutionSummary(cutoff);
            resolutionStats = new AnalyticsDtos.ResolutionStats(summary.getAverageSeconds(), summary.getMedianSeconds(),
                    summary.getWithinDay(), summary.getTotal());
            resolutionBuckets = metrics(repository.resolutionBuckets(cutoff));
            resolutionBySituation = repository.resolutionBySituation(cutoff).stream()
                    .map(row -> new AnalyticsDtos.ResolutionAverage(row.getLabel(), row.getAverageSeconds(), row.getTotal())).toList();
            resolutionByLocation = repository.resolutionByLocation(cutoff).stream()
                    .map(row -> new AnalyticsDtos.ResolutionAverage(row.getLabel(), row.getAverageSeconds(), row.getTotal())).toList();
            resolutionByWeek = repository.resolutionByWeek(cutoff).stream()
                    .map(row -> new AnalyticsDtos.WeeklyResolution(row.getWeek(), row.getAverageSeconds(), row.getTotal())).toList();
        }
        if (status == OccurrenceStatus.OPEN) {
            var backlog = repository.openBacklog(asOf);
            openBacklog = new AnalyticsDtos.OpenBacklog(backlog.getTotal(), backlog.getMedianAgeSeconds(), backlog.getOlderThanWeek());
            openedByWeek = metrics(repository.openedByWeek(cutoff));
        }
        return new AnalyticsDtos.Dashboard(recent.content(), recent.totalElements(), recent.totalElements(),
                metrics(repository.countBySituation(status, cutoff)),
                metrics(repository.countByLocation(status, cutoff)),
                status == OccurrenceStatus.OPEN ? metrics(repository.countByHour(cutoff)) : List.of(),
                status == OccurrenceStatus.OPEN ? metrics(repository.countByDepartment(cutoff)) : List.of(),
                status == OccurrenceStatus.OPEN ? metrics(repository.countByShift(cutoff)) : List.of(),
                resolutionStats,
                resolutionBuckets, resolutionBySituation, resolutionByLocation, resolutionByWeek,
                openBacklog, openedByWeek);
    }

    @Transactional(readOnly = true)
    public AnalyticsDtos.RecentPage recent(OccurrenceStatus status, int page, int size, int days) {
        return recent(status, cutoff(days, Instant.now()), page, size);
    }

    private AnalyticsDtos.RecentPage recent(OccurrenceStatus status, Instant cutoff, int page, int size) {
        List<AnalyticsDtos.Occurrence> rows = repository.findRecent(status, cutoff, PageRequest.of(page, size)).stream()
                .map(row -> new AnalyticsDtos.Occurrence(row.getId(), row.getSituation(), row.getCategory(),
                        row.getLocation(), row.getDepartment(), row.getShift(), row.getReportedAt(), row.getResolvedAt(),
                        safe(row.getConfirmations()), safe(row.getDenials()), safe(row.getTotalInteractions()), row.getResolutionSeconds()))
                .toList();
        return new AnalyticsDtos.RecentPage(rows, repository.countRecent(status, cutoff), page, size);
    }

    private Instant cutoff(int days, Instant asOf) {
        return days == 0 ? Instant.EPOCH : asOf.minus(days, ChronoUnit.DAYS);
    }

    private List<AnalyticsDtos.Metric> metrics(List<OccurrenceRepository.GroupCount> rows) {
        return rows.stream().map(row -> new AnalyticsDtos.Metric(row.getLabel(), row.getTotal())).toList();
    }

    private int safe(Integer value) { return value == null ? 0 : value; }
}
