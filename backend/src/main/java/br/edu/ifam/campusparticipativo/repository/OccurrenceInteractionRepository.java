package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.InteractionType;
import br.edu.ifam.campusparticipativo.entity.OccurrenceInteraction;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OccurrenceInteractionRepository extends JpaRepository<OccurrenceInteraction, UUID> {
    Optional<OccurrenceInteraction> findByOccurrenceIdAndUserId(UUID occurrenceId, UUID userId);
    int countByOccurrenceIdAndType(UUID occurrenceId, InteractionType type);
}
