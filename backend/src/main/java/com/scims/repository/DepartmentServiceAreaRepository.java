package com.scims.repository;

import com.scims.entity.DepartmentServiceArea;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DepartmentServiceAreaRepository extends JpaRepository<DepartmentServiceArea, Long> {
    List<DepartmentServiceArea> findByDepartmentIdOrderByName(Long departmentId);
    List<DepartmentServiceArea> findByActiveTrue();
}
