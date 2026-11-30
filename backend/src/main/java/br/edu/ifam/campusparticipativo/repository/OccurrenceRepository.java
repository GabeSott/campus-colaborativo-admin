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

    @Query(value = """
            SELECT occurrence_id AS id, situation_name AS situation, category, location_name AS location,
                   department_acronym AS department, shift, reported_at AS "reportedAt",
                   resolved_at AS "resolvedAt", confirmations, denials, total_interactions AS "totalInteractions",
                   resolution_seconds AS "resolutionSeconds"
            FROM vw_analytics_occurrences
            WHERE status = :#{#status.name()}
            ORDER BY reported_at DESC
            """, nativeQuery = true)
    List<OccurrenceRow> findRecent(@Param("status") OccurrenceStatus status, Pageable pageable);

    @Query(value = """
            SELECT situation_name AS label, occurrence_count AS total
            FROM vw_analytics_occurrences_by_situation
            WHERE status = :#{#status.name()}
            ORDER BY total DESC, label
            """, nativeQuery = true)
    List<GroupCount> countBySituation(@Param("status") OccurrenceStatus status);

    @Query(value = """
            SELECT location_name || ' (' || department_acronym || ')' AS label, occurrence_count AS total
            FROM vw_analytics_occurrences_by_location
            WHERE status = :#{#status.name()}
            ORDER BY total DESC, label
            """, nativeQuery = true)
    List<GroupCount> countByLocation(@Param("status") OccurrenceStatus status);

    @Query(value = """
            SELECT lpad(reported_hour::text, 2, '0') || ':00' AS label, occurrence_count AS total
            FROM vw_analytics_occurrences_by_hour
            WHERE status = :#{#status.name()}
            ORDER BY reported_hour
            """, nativeQuery = true)
    List<GroupCount> countByHour(@Param("status") OccurrenceStatus status);
}
