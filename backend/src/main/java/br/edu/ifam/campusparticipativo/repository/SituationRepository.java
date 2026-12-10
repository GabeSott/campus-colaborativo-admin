package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.Situation;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SituationRepository extends JpaRepository<Situation, UUID> {
    @Query("select s from Situation s where lower(s.name) like :term or lower(s.category) like :term")
    Page<Situation> search(@Param("term") String term, Pageable pageable);
    boolean existsByNameIgnoreCaseAndCategoryIgnoreCase(String name, String category);
    boolean existsByNameIgnoreCaseAndCategoryIgnoreCaseAndIdNot(String name, String category, UUID id);
}
