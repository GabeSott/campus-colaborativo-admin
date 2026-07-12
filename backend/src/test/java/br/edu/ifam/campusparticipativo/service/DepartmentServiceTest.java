package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.edu.ifam.campusparticipativo.dto.DepartmentDtos;
import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.mapper.AdministrativeMapper;
import br.edu.ifam.campusparticipativo.repository.DepartmentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class DepartmentServiceTest {
    @Mock DepartmentRepository repository;
    @Mock AuditService auditService;
    private DepartmentService service;

    @BeforeEach
    void setUp() {
        service = new DepartmentService(repository, new AdministrativeMapper(), auditService);
    }

    @Test
    void shouldNormalizeAndCreateDepartment() {
        when(repository.existsByAcronymIgnoreCase("DAIC")).thenReturn(false);
        when(repository.save(any(Department.class))).thenAnswer(invocation -> invocation.getArgument(0));

        DepartmentDtos.Response response = service.create(new DepartmentDtos.Request(" daic ", " Informática "));

        ArgumentCaptor<Department> captor = ArgumentCaptor.forClass(Department.class);
        verify(repository).save(captor.capture());
        assertThat(captor.getValue().getAcronym()).isEqualTo("DAIC");
        assertThat(response.name()).isEqualTo("Informática");
    }

    @Test
    void shouldRejectDuplicateAcronym() {
        when(repository.existsByAcronymIgnoreCase("DAIC")).thenReturn(true);

        assertThatThrownBy(() -> service.create(new DepartmentDtos.Request("DAIC", "Informática")))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("sigla");
    }
}
