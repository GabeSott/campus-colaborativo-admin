package br.edu.ifam.campusparticipativo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "departments", uniqueConstraints = @UniqueConstraint(name = "uk_department_acronym", columnNames = "acronym"))
public class Department extends BaseEntity {

    @Column(nullable = false, length = 20)
    private String acronym;

    @Column(nullable = false, length = 150)
    private String name;

    protected Department() {}

    public Department(String acronym, String name) {
        this.acronym = acronym;
        this.name = name;
    }

    public void update(String acronym, String name) {
        this.acronym = acronym;
        this.name = name;
    }

    public String getAcronym() { return acronym; }
    public String getName() { return name; }
}
