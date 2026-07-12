package br.edu.ifam.campusparticipativo.mapper;

import br.edu.ifam.campusparticipativo.dto.DepartmentDtos;
import br.edu.ifam.campusparticipativo.dto.LocationDtos;
import br.edu.ifam.campusparticipativo.dto.SituationDtos;
import br.edu.ifam.campusparticipativo.dto.UserDtos;
import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.entity.Location;
import br.edu.ifam.campusparticipativo.entity.Situation;
import br.edu.ifam.campusparticipativo.entity.User;
import org.springframework.stereotype.Component;

@Component
public class AdministrativeMapper {

    public DepartmentDtos.Response toResponse(Department value) {
        return new DepartmentDtos.Response(value.getId(), value.getAcronym(), value.getName());
    }

    public LocationDtos.Response toResponse(Location value) {
        return new LocationDtos.Response(value.getId(), value.getName(), toResponse(value.getDepartment()));
    }

    public SituationDtos.Response toResponse(Situation value) {
        return new SituationDtos.Response(value.getId(), value.getName(), value.getCategory());
    }

    public UserDtos.Response toResponse(User value) {
        DepartmentDtos.Response department = value.getDepartment() == null ? null : toResponse(value.getDepartment());
        return new UserDtos.Response(value.getId(), value.getName(), value.getEmail(), value.getPosition(),
                department, value.getRole(), value.isActive(), value.isMfaEnabled(), value.isBootstrapAdmin(), null, null);
    }
}
