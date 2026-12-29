package com.scims.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** Rectangular service area of a department (WGS84 degrees). */
@Entity
@Table(name = "department_service_areas")
@Getter @Setter @NoArgsConstructor
public class DepartmentServiceArea {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "department_id", nullable = false) private Long departmentId;
    @Column(nullable = false, length = 100) private String name;
    @Column(name = "min_lat", nullable = false) private double minLat;
    @Column(name = "max_lat", nullable = false) private double maxLat;
    @Column(name = "min_lng", nullable = false) private double minLng;
    @Column(name = "max_lng", nullable = false) private double maxLng;
    @Column(nullable = false) private boolean active = true;
    @Column(name = "created_at", nullable = false, updatable = false) private LocalDateTime createdAt;
    @PrePersist protected void onCreate() { createdAt = LocalDateTime.now(); }

    public boolean contains(double lat, double lng) { return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng; }
}
