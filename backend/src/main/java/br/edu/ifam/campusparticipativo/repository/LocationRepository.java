package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.Location;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LocationRepository extends JpaRepository<Location, UUID> {
    @Query("select l from Location l where lower(l.name) like :term or lower(l.department.acronym) like :term")
    Page<Location> search(@Param("term") String term, Pageable pageable);
    boolean existsByNameIgnoreCaseAndDepartmentId(String name, UUID departmentId);
    boolean existsByNameIgnoreCaseAndDepartmentIdAndIdNot(String name, UUID departmentId, UUID id);
}
