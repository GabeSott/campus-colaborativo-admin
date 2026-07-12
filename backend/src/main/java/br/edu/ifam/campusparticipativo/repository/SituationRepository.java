package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.Situation;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SituationRepository extends JpaRepository<Situation, UUID> {
    boolean existsByNameIgnoreCaseAndCategoryIgnoreCase(String name, String category);
    boolean existsByNameIgnoreCaseAndCategoryIgnoreCaseAndIdNot(String name, String category, UUID id);
}
