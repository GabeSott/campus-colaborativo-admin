package br.edu.ifam.campusparticipativo.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Column;

@Entity
@Table(name = "locations")
public class Location extends BaseEntity {

    @Column(nullable = false, length = 150)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    protected Location() {}

    public Location(String name, Department department) {
        this.name = name;
        this.department = department;
    }

    public void update(String name, Department department) {
        this.name = name;
        this.department = department;
    }

    public String getName() { return name; }
    public Department getDepartment() { return department; }
}
