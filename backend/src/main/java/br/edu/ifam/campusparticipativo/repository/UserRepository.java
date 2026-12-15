package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.entity.Role;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, UUID> {
    @Query("select u from User u left join u.department d where lower(u.name) like :term or lower(u.email) like :term or lower(u.position) like :term or lower(d.acronym) like :term")
    Page<User> search(@Param("term") String term, Pageable pageable);
    @EntityGraph(attributePaths = "department")
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCaseAndIdNot(String email, UUID id);
    boolean existsByMfaEnabledFalse();
    long countByRoleAndActiveTrue(Role role);

    @Query(value = "SELECT EXISTS (SELECT 1 FROM occurrence_interactions WHERE user_id = :userId)", nativeQuery = true)
    boolean hasOccurrenceInteractions(@Param("userId") UUID userId);
}
