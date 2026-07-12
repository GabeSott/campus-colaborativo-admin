package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.AnalyticsDtos;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.repository.OccurrenceRepository;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalyticsService {
    private final OccurrenceRepository repository;

    public AnalyticsService(OccurrenceRepository repository) { this.repository = repository; }

    @Transactional(readOnly = true)
    public AnalyticsDtos.Dashboard dashboard(OccurrenceStatus status, int limit) {
        List<AnalyticsDtos.Occurrence> recent = repository.findRecent(status, PageRequest.of(0, limit)).stream()
                .map(row -> new AnalyticsDtos.Occurrence(row.getId(), row.getSituation(), row.getCategory(),
                        row.getLocation(), row.getDepartment(), row.getShift(), row.getReportedAt(), row.getResolvedAt(),
                        safe(row.getConfirmations()), safe(row.getDenials()), safe(row.getTotalInteractions()), row.getResolutionSeconds()))
                .toList();
        return new AnalyticsDtos.Dashboard(recent, metrics(repository.countBySituation(status)),
                metrics(repository.countByLocation(status)), metrics(repository.countByHour(status)));
    }

    private List<AnalyticsDtos.Metric> metrics(List<OccurrenceRepository.GroupCount> rows) {
        return rows.stream().map(row -> new AnalyticsDtos.Metric(row.getLabel(), row.getTotal())).toList();
    }

    private int safe(Integer value) { return value == null ? 0 : value; }
}
