package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.entity.Role;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, UUID> {
    @EntityGraph(attributePaths = "department")
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCaseAndIdNot(String email, UUID id);
    boolean existsByMfaEnabledFalse();
    long countByRoleAndActiveTrue(Role role);
}
