package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.entity.InteractionType;
import br.edu.ifam.campusparticipativo.entity.Location;
import br.edu.ifam.campusparticipativo.entity.Occurrence;
import br.edu.ifam.campusparticipativo.entity.OccurrenceInteraction;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.entity.Role;
import br.edu.ifam.campusparticipativo.entity.Shift;
import br.edu.ifam.campusparticipativo.entity.Situation;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.repository.LocationRepository;
import br.edu.ifam.campusparticipativo.repository.OccurrenceInteractionRepository;
import br.edu.ifam.campusparticipativo.repository.OccurrenceRepository;
import br.edu.ifam.campusparticipativo.repository.SituationRepository;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class OccurrenceServiceTest {
    @Mock OccurrenceRepository repository;
    @Mock OccurrenceInteractionRepository interactions;
    @Mock SituationRepository situations;
    @Mock LocationRepository locations;
    @Mock UserRepository users;
    @Mock AuditService audit;
    private OccurrenceService service;
    private UUID occurrenceId;
    private Occurrence occurrence;

    @BeforeEach
    void setUp() {
        service = new OccurrenceService(repository, interactions, situations, locations, users, audit);
        occurrenceId = UUID.randomUUID();
        occurrence = new Occurrence(new Situation("Luz acesa", "Energia"),
                new Location("Sala 1", new Department("TI", "Tecnologia")), null,
                Shift.MORNING, OccurrenceStatus.OPEN, Instant.now().minusSeconds(3600), null);
        ReflectionTestUtils.setField(occurrence, "id", occurrenceId);
    }

    @Test
    void resolvingSetsStatusAndTimestampAndRejectsRepeat() {
        when(repository.findById(occurrenceId)).thenReturn(Optional.of(occurrence));

        var response = service.resolve(occurrenceId);

        assertThat(response.status()).isEqualTo(OccurrenceStatus.RESOLVED);
        assertThat(response.resolvedAt()).isNotNull();
        assertThat(response.resolutionSeconds()).isGreaterThanOrEqualTo(3600);
        verify(audit).record("RESOLVE", "OCCURRENCE", occurrenceId, null);
        assertThatThrownBy(() -> service.resolve(occurrenceId)).isInstanceOf(BusinessException.class);
    }

    @Test
    void evaluationCreatesOneInteractionForUser() {
        UUID userId = UUID.randomUUID();
        when(repository.findById(occurrenceId)).thenReturn(Optional.of(occurrence));
        when(users.findById(userId)).thenReturn(Optional.of(new User("Ana", "ana@example.org", "Gestora", null, Role.ROLE_ADMIN, "hash")));
        when(interactions.findByOccurrenceIdAndUserId(occurrenceId, userId)).thenReturn(Optional.empty());

        service.evaluate(occurrenceId, userId, InteractionType.CONFIRM);

        ArgumentCaptor<OccurrenceInteraction> saved = ArgumentCaptor.forClass(OccurrenceInteraction.class);
        verify(interactions).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getType()).isEqualTo(InteractionType.CONFIRM);
        assertThat(saved.getValue().getOccurrence()).isSameAs(occurrence);
        verify(audit).record("EVALUATE", "OCCURRENCE", occurrenceId, "CONFIRM");
    }

    @Test
    void evaluationChangesExistingVoteWithoutCreatingAnother() {
        UUID userId = UUID.randomUUID();
        User user = new User("Ana", "ana@example.org", "Gestora", null, Role.ROLE_ADMIN, "hash");
        OccurrenceInteraction existing = new OccurrenceInteraction(occurrence, user, InteractionType.CONFIRM);
        ReflectionTestUtils.setField(existing, "id", UUID.randomUUID());
        when(repository.findById(occurrenceId)).thenReturn(Optional.of(occurrence));
        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(interactions.findByOccurrenceIdAndUserId(occurrenceId, userId)).thenReturn(Optional.of(existing));

        service.evaluate(occurrenceId, userId, InteractionType.DENY);

        assertThat(existing.getType()).isEqualTo(InteractionType.DENY);
        verify(interactions).saveAndFlush(existing);
        verify(audit).record("EVALUATE", "OCCURRENCE", occurrenceId, "DENY");
    }
}
