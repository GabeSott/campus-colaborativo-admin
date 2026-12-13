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

    interface ResolutionAverage {
        String getLabel();
        Long getAverageSeconds();
        Long getTotal();
    }

    interface WeeklyResolution {
        String getWeek();
        Long getAverageSeconds();
        Long getTotal();
    }

    interface OpenBacklog {
        Long getTotal();
        Long getMedianAgeSeconds();
        Long getOlderThanWeek();
    }

    @Query(value = """
            SELECT COUNT(*)::BIGINT AS total,
                   ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP
                     (ORDER BY EXTRACT(EPOCH FROM (CAST(:asOf AS timestamptz) - reported_at))))::BIGINT AS "medianAgeSeconds",
                   COUNT(*) FILTER (WHERE reported_at < CAST(:asOf AS timestamptz) - interval '7 days')::BIGINT AS "olderThanWeek"
            FROM occurrences WHERE status = 'OPEN'
            """, nativeQuery = true)
    OpenBacklog openBacklog(@Param("asOf") Instant asOf);

    @Query(value = """
            SELECT date_trunc('week', reported_at AT TIME ZONE 'America/Manaus')::date::text AS label,
                   COUNT(*)::BIGINT AS total
            FROM occurrences
            WHERE reported_at >= :cutoff
            GROUP BY 1 ORDER BY 1
            """, nativeQuery = true)
    List<GroupCount> openedByWeek(@Param("cutoff") Instant cutoff);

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
            SELECT situation_name || ' — ' || category AS label, COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = :#{#status.name()}
              AND (CASE WHEN status = 'RESOLVED' THEN resolved_at ELSE reported_at END) >= :cutoff
            GROUP BY situation_id, situation_name, category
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
            SELECT department_acronym AS label, COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = 'OPEN' AND reported_at >= :cutoff
            GROUP BY department_acronym
            ORDER BY total DESC, label
            """, nativeQuery = true)
    List<GroupCount> countByDepartment(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT CASE shift WHEN 'MORNING' THEN 'Manhã' WHEN 'AFTERNOON' THEN 'Tarde'
                   ELSE 'Noite' END AS label, COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = 'OPEN' AND reported_at >= :cutoff
            GROUP BY shift
            ORDER BY CASE shift WHEN 'MORNING' THEN 1 WHEN 'AFTERNOON' THEN 2 ELSE 3 END
            """, nativeQuery = true)
    List<GroupCount> countByShift(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT ROUND(AVG(resolution_seconds))::BIGINT AS "averageSeconds",
                   ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY resolution_seconds))::BIGINT AS "medianSeconds",
                   COUNT(*) FILTER (WHERE resolution_seconds <= 86400)::BIGINT AS "withinDay",
                   COUNT(*)::BIGINT AS "total"
            FROM vw_analytics_occurrences
            WHERE status = 'RESOLVED' AND resolved_at >= :cutoff
            """, nativeQuery = true)
    ResolutionSummary resolutionSummary(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT CASE
                     WHEN resolution_seconds < 3600 THEN 'Menos de 1 h'
                     WHEN resolution_seconds < 14400 THEN '1 a menos de 4 h'
                     WHEN resolution_seconds < 86400 THEN '4 a menos de 24 h'
                     WHEN resolution_seconds < 259200 THEN '1 a menos de 3 dias'
                     ELSE '3 dias ou mais'
                   END AS label, COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = 'RESOLVED' AND resolved_at >= :cutoff
            GROUP BY 1
            ORDER BY MIN(resolution_seconds)
            """, nativeQuery = true)
    List<GroupCount> resolutionBuckets(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT situation_name || ' — ' || category AS label, ROUND(AVG(resolution_seconds))::BIGINT AS "averageSeconds",
                   COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = 'RESOLVED' AND resolved_at >= :cutoff
            GROUP BY situation_id, situation_name, category
            ORDER BY "averageSeconds" DESC, label
            """, nativeQuery = true)
    List<ResolutionAverage> resolutionBySituation(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT location_name || ' (' || department_acronym || ')' AS label,
                   ROUND(AVG(resolution_seconds))::BIGINT AS "averageSeconds",
                   COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = 'RESOLVED' AND resolved_at >= :cutoff
            GROUP BY location_id, location_name, department_acronym
            ORDER BY "averageSeconds" DESC, label
            """, nativeQuery = true)
    List<ResolutionAverage> resolutionByLocation(@Param("cutoff") Instant cutoff);

    @Query(value = """
            SELECT date_trunc('week', resolved_at AT TIME ZONE 'America/Manaus')::date::text AS week,
                   ROUND(AVG(resolution_seconds))::BIGINT AS "averageSeconds",
                   COUNT(*)::BIGINT AS total
            FROM vw_analytics_occurrences
            WHERE status = 'RESOLVED' AND resolved_at >= :cutoff
            GROUP BY 1
            ORDER BY 1
            """, nativeQuery = true)
    List<WeeklyResolution> resolutionByWeek(@Param("cutoff") Instant cutoff);
}
