package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.Department;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DepartmentRepository extends JpaRepository<Department, UUID> {
    @Query("select d from Department d where lower(d.acronym) like :term or lower(d.name) like :term")
    Page<Department> search(@Param("term") String term, Pageable pageable);
    boolean existsByAcronymIgnoreCase(String acronym);
    boolean existsByAcronymIgnoreCaseAndIdNot(String acronym, UUID id);
}
