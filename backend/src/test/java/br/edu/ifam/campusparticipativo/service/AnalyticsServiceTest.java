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
        when(repository.findRecent(eq(OccurrenceStatus.RESOLVED), eq(Instant.EPOCH), any(Pageable.class))).thenReturn(List.of());
        when(repository.countBySituation(OccurrenceStatus.RESOLVED, Instant.EPOCH)).thenReturn(List.of());
        when(repository.countByLocation(OccurrenceStatus.RESOLVED, Instant.EPOCH)).thenReturn(List.of());
        when(repository.resolutionSummary(Instant.EPOCH)).thenReturn(summary);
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
        verify(repository).resolutionSummary(Instant.EPOCH);
    }

    @Test
    void openViewAppliesOneCutoffToAllMetrics() {
        OccurrenceRepository repository = mock(OccurrenceRepository.class);
        when(repository.findRecent(eq(OccurrenceStatus.OPEN), any(Instant.class), any(Pageable.class))).thenReturn(List.of());
        when(repository.countBySituation(eq(OccurrenceStatus.OPEN), any(Instant.class))).thenReturn(List.of());
        when(repository.countByLocation(eq(OccurrenceStatus.OPEN), any(Instant.class))).thenReturn(List.of());
        when(repository.countByHour(any(Instant.class))).thenReturn(List.of());
        Instant earliest = Instant.now().minus(7, ChronoUnit.DAYS);

        var dashboard = new AnalyticsService(repository).dashboard(OccurrenceStatus.OPEN, 20, 7);

        ArgumentCaptor<Instant> cutoff = ArgumentCaptor.forClass(Instant.class);
        verify(repository).findRecent(eq(OccurrenceStatus.OPEN), cutoff.capture(), any(Pageable.class));
        assertThat(cutoff.getValue()).isBetween(earliest, Instant.now().minus(7, ChronoUnit.DAYS));
        verify(repository).countBySituation(OccurrenceStatus.OPEN, cutoff.getValue());
        verify(repository).countByLocation(OccurrenceStatus.OPEN, cutoff.getValue());
        verify(repository).countByHour(cutoff.getValue());
        verify(repository, never()).resolutionSummary(any(Instant.class));
        assertThat(dashboard.resolutionStats()).isNull();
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
