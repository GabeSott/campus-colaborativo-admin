package br.edu.ifam.campusparticipativo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "users", uniqueConstraints = @UniqueConstraint(name = "uk_user_email", columnNames = "email"))
public class User extends BaseEntity {

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 254)
    private String email;

    @Column(nullable = false, length = 100)
    private String position;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private Role role;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "token_version", nullable = false)
    private int tokenVersion;

    @Column(name = "mfa_secret_encrypted", length = 512)
    private String mfaSecretEncrypted;

    @Column(name = "mfa_enabled", nullable = false)
    private boolean mfaEnabled;

    @Column(name = "bootstrap_admin", nullable = false)
    private boolean bootstrapAdmin;

    protected User() {}

    public User(String name, String email, String position, Department department, Role role, String passwordHash) {
        this.name = name;
        this.email = email;
        this.position = position;
        this.department = department;
        this.role = role;
        this.passwordHash = passwordHash;
    }

    public void update(String name, String email, String position, Department department, Role role, boolean active) {
        this.name = name;
        this.email = email;
        this.position = position;
        this.department = department;
        this.role = role;
        this.active = active;
    }

    public void changePassword(String passwordHash) { this.passwordHash = passwordHash; }
    public void revokeTokens() { tokenVersion++; }
    public void enableMfa(String encryptedSecret) { this.mfaSecretEncrypted = encryptedSecret; this.mfaEnabled = true; revokeTokens(); }
    public void markBootstrapAdmin() { this.bootstrapAdmin = true; }
    public String getName() { return name; }
    public String getEmail() { return email; }
    public String getPosition() { return position; }
    public Department getDepartment() { return department; }
    public Role getRole() { return role; }
    public String getPasswordHash() { return passwordHash; }
    public boolean isActive() { return active; }
    public int getTokenVersion() { return tokenVersion; }
    public String getMfaSecretEncrypted() { return mfaSecretEncrypted; }
    public boolean isMfaEnabled() { return mfaEnabled; }
    public boolean isBootstrapAdmin() { return bootstrapAdmin; }
}
