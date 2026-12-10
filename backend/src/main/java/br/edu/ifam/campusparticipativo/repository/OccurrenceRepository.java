package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.Occurrence;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OccurrenceRepository extends JpaRepository<Occurrence, UUID> {

    interface OccurrenceRow {
        UUID getId();
        String getSituation();
        String getCategory();
        String getLocation();
        String getDepartment();
        String getShift();
        Instant getReportedAt();
        Instant getResolvedAt();
        Integer getConfirmations();
        Integer getDenials();
        Integer getTotalInteractions();
        Long getResolutionSeconds();
    }

    interface GroupCount {
        String getLabel();
        Long getTotal();
    }

    interface ResolutionSummary {
        Long getAverageSeconds();
        Long getMedianSeconds();
        Long getWithinDay();
        Long getTotal();
    }

    @Query(value = """
            SELECT occurrence_id AS id, situation_name AS situation, category, location_name AS location,
                   department_acronym AS department, shift, reported_at AS "reportedAt",
                   resolved_at AS "resolvedAt", confirmations, denials, total_interactions AS "totalInteractions",
                   resolution_seconds AS "resolutionSeconds"
            FROM vw_analytics_occurrences
            WHERE status = :#{#status.name()}
              AND (CASE WHEN status = 'RESOLVED' THEN resolved_at ELSE reported_at END) >= :cutoff
            ORDER BY CASE WHEN :#{#status.name()} = 'RESOLVED' THEN resolved_at ELSE reported_at END DESC,
                     occurrence_id DESC
            """, nativeQuery = true)
    List<OccurrenceRow> findRecent(@Param("status") OccurrenceStatus status, @Param("cutoff") Instant cutoff,
                                   Pageable pageable);

    @Query(value = """
            SELECT COUNT(*) FROM vw_analytics_occurrences
            WHERE status = :#{#status.name()}
              AND (CASE WHEN status = 'RESOLVED' THEN resolved_at ELSE reported_at END) >= :cutoff
            """, nativeQuery = true)
    long countRecent(@Param("status") OccurrenceStatus status, @Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT situation_name AS label, COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = :#{#status.name()}
              AND (CASE WHEN status = 'RESOLVED' THEN resolved_at ELSE reported_at END) >= :cutoff
            GROUP BY situation_id, situation_name
            ORDER BY total DESC, label
            """, nativeQuery = true)
    List<GroupCount> countBySituation(@Param("status") OccurrenceStatus status, @Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT location_name || ' (' || department_acronym || ')' AS label, COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = :#{#status.name()}
              AND (CASE WHEN status = 'RESOLVED' THEN resolved_at ELSE reported_at END) >= :cutoff
            GROUP BY location_id, location_name, department_acronym
            ORDER BY total DESC, label
            """, nativeQuery = true)
    List<GroupCount> countByLocation(@Param("status") OccurrenceStatus status, @Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT lpad(reported_hour::text, 2, '0') || ':00' AS label, COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = 'OPEN' AND reported_at >= :cutoff
            GROUP BY reported_hour
            ORDER BY reported_hour
            """, nativeQuery = true)
    List<GroupCount> countByHour(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT ROUND(AVG(resolution_seconds))::BIGINT AS "averageSeconds",
                   ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY resolution_seconds))::BIGINT AS "medianSeconds",
                   COUNT(*) FILTER (WHERE resolution_seconds <= 86400)::BIGINT AS "withinDay",
                   COUNT(*)::BIGINT AS "total"
            FROM vw_analytics_occurrences
            WHERE status = 'RESOLVED' AND resolved_at >= :cutoff
            """, nativeQuery = true)
    ResolutionSummary resolutionSummary(@Param("cutoff") Instant cutoff);
}
