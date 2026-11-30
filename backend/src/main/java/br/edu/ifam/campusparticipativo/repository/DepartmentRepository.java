package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.Department;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DepartmentRepository extends JpaRepository<Department, UUID> {
    boolean existsByAcronymIgnoreCase(String acronym);
    boolean existsByAcronymIgnoreCaseAndIdNot(String acronym, UUID id);
}
