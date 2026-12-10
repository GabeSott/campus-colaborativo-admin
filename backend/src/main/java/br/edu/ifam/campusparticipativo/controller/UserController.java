package br.edu.ifam.campusparticipativo.controller;

import br.edu.ifam.campusparticipativo.dto.UserDtos;
import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.entity.Role;
import br.edu.ifam.campusparticipativo.service.UserService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;

@Validated
@RestController
@RequestMapping("/api/v1/users")
public class UserController {
    private final UserService service;
    public UserController(UserService service) { this.service = service; }
    @GetMapping public ResponseEntity<PageResponse<UserDtos.Response>> findAll(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "") String search) {
        return ResponseEntity.ok(service.findAll(page, size, search));
    }
    @GetMapping("/roles") public ResponseEntity<List<Role>> roles() { return ResponseEntity.ok(List.of(Role.values())); }
    @GetMapping("/{id}") public ResponseEntity<UserDtos.Response> findById(@PathVariable UUID id) { return ResponseEntity.ok(service.findById(id)); }
    @PostMapping public ResponseEntity<UserDtos.Response> create(@Valid @RequestBody UserDtos.CreateRequest request) {
        UserDtos.Response created = service.create(request);
        return ResponseEntity.created(URI.create("/api/v1/users/" + created.id())).body(created);
    }
    @PutMapping("/{id}") public ResponseEntity<UserDtos.Response> update(@PathVariable UUID id, @Valid @RequestBody UserDtos.UpdateRequest request) { return ResponseEntity.ok(service.update(id, request)); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(@PathVariable UUID id) { service.delete(id); return ResponseEntity.noContent().build(); }
    @PostMapping("/{id}/mfa/reset") public ResponseEntity<UserDtos.MfaSetupResponse> resetMfa(@PathVariable UUID id) {
        return ResponseEntity.ok(service.resetMfa(id));
    }
}
