package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.never;

import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.repository.OccurrenceRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageRequest;
import org.mockito.ArgumentCaptor;

class AnalyticsServiceTest {

    @Test
    void resolvedViewUsesAggregateResolutionTimesAndOmitsReportedHours() {
        OccurrenceRepository repository = mock(OccurrenceRepository.class);
        OccurrenceRepository.ResolutionSummary summary = mock(OccurrenceRepository.ResolutionSummary.class);
        OccurrenceRepository.GroupCount bucket = mock(OccurrenceRepository.GroupCount.class);
        OccurrenceRepository.ResolutionAverage bySituation = mock(OccurrenceRepository.ResolutionAverage.class);
        OccurrenceRepository.WeeklyResolution byWeek = mock(OccurrenceRepository.WeeklyResolution.class);
        when(repository.findRecent(eq(OccurrenceStatus.RESOLVED), eq(Instant.EPOCH), any(Pageable.class))).thenReturn(List.of());
        when(repository.countBySituation(OccurrenceStatus.RESOLVED, Instant.EPOCH)).thenReturn(List.of());
        when(repository.countByLocation(OccurrenceStatus.RESOLVED, Instant.EPOCH)).thenReturn(List.of());
        when(repository.resolutionSummary(Instant.EPOCH)).thenReturn(summary);
        when(repository.resolutionBuckets(Instant.EPOCH)).thenReturn(List.of(bucket));
        when(repository.resolutionBySituation(Instant.EPOCH)).thenReturn(List.of(bySituation));
        when(repository.resolutionByLocation(Instant.EPOCH)).thenReturn(List.of());
        when(repository.resolutionByWeek(Instant.EPOCH)).thenReturn(List.of(byWeek));
        when(bucket.getLabel()).thenReturn("Até 1 h");
        when(bucket.getTotal()).thenReturn(3L);
        when(bySituation.getLabel()).thenReturn("Iluminação");
        when(bySituation.getAverageSeconds()).thenReturn(7200L);
        when(bySituation.getTotal()).thenReturn(2L);
        when(byWeek.getWeek()).thenReturn("2026-12-07");
        when(byWeek.getAverageSeconds()).thenReturn(5400L);
        when(byWeek.getTotal()).thenReturn(4L);
        when(repository.countRecent(OccurrenceStatus.RESOLVED, Instant.EPOCH)).thenReturn(48L);
        when(summary.getAverageSeconds()).thenReturn(7200L);
        when(summary.getMedianSeconds()).thenReturn(5400L);
        when(summary.getWithinDay()).thenReturn(8L);
        when(summary.getTotal()).thenReturn(10L);

        var dashboard = new AnalyticsService(repository).dashboard(OccurrenceStatus.RESOLVED, 20, 0);

        assertThat(dashboard.byHour()).isEmpty();
        assertThat(dashboard.recentTotal()).isEqualTo(48L);
        assertThat(dashboard.resolutionStats().averageSeconds()).isEqualTo(7200L);
        assertThat(dashboard.resolutionStats().medianSeconds()).isEqualTo(5400L);
        assertThat(dashboard.resolutionStats().withinDay()).isEqualTo(8L);
        assertThat(dashboard.resolutionStats().total()).isEqualTo(10L);
        assertThat(dashboard.resolutionBuckets()).extracting("label").containsExactly("Até 1 h");
        assertThat(dashboard.resolutionBySituation().getFirst().averageSeconds()).isEqualTo(7200L);
        assertThat(dashboard.resolutionByWeek().getFirst().week()).isEqualTo("2026-12-07");
        verify(repository).resolutionSummary(Instant.EPOCH);
        verify(repository).resolutionByWeek(Instant.EPOCH);
    }

    @Test
    void openViewAppliesOneCutoffToAllMetrics() {
        OccurrenceRepository repository = mock(OccurrenceRepository.class);
        OccurrenceRepository.OpenBacklog backlog = mock(OccurrenceRepository.OpenBacklog.class);
        when(repository.findRecent(eq(OccurrenceStatus.OPEN), any(Instant.class), any(Pageable.class))).thenReturn(List.of());
        when(repository.countBySituation(eq(OccurrenceStatus.OPEN), any(Instant.class))).thenReturn(List.of());
        when(repository.countByLocation(eq(OccurrenceStatus.OPEN), any(Instant.class))).thenReturn(List.of());
        when(repository.countByHour(any(Instant.class))).thenReturn(List.of());
        when(repository.countByDepartment(any(Instant.class))).thenReturn(List.of());
        when(repository.countByShift(any(Instant.class))).thenReturn(List.of());
        when(repository.openBacklog(any(Instant.class))).thenReturn(backlog);
        when(repository.openedByWeek(any(Instant.class))).thenReturn(List.of());
        when(backlog.getTotal()).thenReturn(24L);
        when(backlog.getMedianAgeSeconds()).thenReturn(86400L);
        when(backlog.getOlderThanWeek()).thenReturn(5L);
        Instant earliest = Instant.now().minus(7, ChronoUnit.DAYS);

        var dashboard = new AnalyticsService(repository).dashboard(OccurrenceStatus.OPEN, 20, 7);

        ArgumentCaptor<Instant> cutoff = ArgumentCaptor.forClass(Instant.class);
        verify(repository).findRecent(eq(OccurrenceStatus.OPEN), cutoff.capture(), any(Pageable.class));
        assertThat(cutoff.getValue()).isBetween(earliest, Instant.now().minus(7, ChronoUnit.DAYS));
        verify(repository).countBySituation(OccurrenceStatus.OPEN, cutoff.getValue());
        verify(repository).countByLocation(OccurrenceStatus.OPEN, cutoff.getValue());
        verify(repository).countByHour(cutoff.getValue());
        verify(repository).countByDepartment(cutoff.getValue());
        verify(repository).countByShift(cutoff.getValue());
        verify(repository).openedByWeek(cutoff.getValue());
        assertThat(dashboard.openBacklog().total()).isEqualTo(24L);
        assertThat(dashboard.openBacklog().medianAgeSeconds()).isEqualTo(86400L);
        verify(repository, never()).resolutionSummary(any(Instant.class));
        assertThat(dashboard.resolutionStats()).isNull();
        assertThat(dashboard.resolutionByWeek()).isEmpty();
    }

    @Test
    void recentPageUsesRequestedOffsetAndFilteredTotal() {
        OccurrenceRepository repository = mock(OccurrenceRepository.class);
        when(repository.findRecent(OccurrenceStatus.RESOLVED, Instant.EPOCH, PageRequest.of(1, 20)))
                .thenReturn(List.of());
        when(repository.countRecent(OccurrenceStatus.RESOLVED, Instant.EPOCH)).thenReturn(48L);

        var result = new AnalyticsService(repository).recent(OccurrenceStatus.RESOLVED, 1, 20, 0);

        assertThat(result.page()).isEqualTo(1);
        assertThat(result.size()).isEqualTo(20);
        assertThat(result.totalElements()).isEqualTo(48L);
        verify(repository).findRecent(OccurrenceStatus.RESOLVED, Instant.EPOCH, PageRequest.of(1, 20));
    }
}
