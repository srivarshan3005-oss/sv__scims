package com.scims.repository;

import com.scims.entity.Subcategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubcategoryRepository extends JpaRepository<Subcategory, Long> {
    List<Subcategory> findByCategoryIdOrderByName(Long categoryId);
    List<Subcategory> findByCategoryIdAndActiveTrueOrderByName(Long categoryId);
    Optional<Subcategory> findByIdAndCategoryId(Long id, Long categoryId);
    boolean existsByCategoryIdAndNameIgnoreCase(Long categoryId, String name);
}
