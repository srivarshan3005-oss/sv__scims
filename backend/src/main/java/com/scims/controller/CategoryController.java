package com.scims.controller;

import com.scims.dto.request.CategoryRequest;
import com.scims.dto.response.ApiResponse;
import com.scims.dto.response.CategoryResponse;
import com.scims.service.CategoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryService categoryService;
    private final com.scims.service.SubcategoryService subcategoryService;

    // Public - active categories for complaint form
    @GetMapping("/active")
    public ResponseEntity<ApiResponse<List<CategoryResponse>>> getActiveCategories() {
        return ResponseEntity.ok(ApiResponse.success(categoryService.getActiveCategories()));
    }

    // Admin only
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<CategoryResponse>>> getAllCategories() {
        return ResponseEntity.ok(ApiResponse.success(categoryService.getAllCategories()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<CategoryResponse>> createCategory(
            @Valid @RequestBody CategoryRequest request) {
        CategoryResponse response = categoryService.createCategory(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Category created", response));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<CategoryResponse>> updateCategory(
            @PathVariable Long id,
            @Valid @RequestBody CategoryRequest request) {
        CategoryResponse response = categoryService.updateCategory(id, request);
        return ResponseEntity.ok(ApiResponse.success("Category updated", response));
    }

    @PatchMapping("/{id}/toggle")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> toggleStatus(@PathVariable Long id) {
        categoryService.toggleCategoryStatus(id);
        return ResponseEntity.ok(ApiResponse.success("Category status toggled", null));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteCategory(@PathVariable Long id) {
        categoryService.deleteCategory(id);
        return ResponseEntity.ok(ApiResponse.success("Category deleted", null));
    }

    // ---- subcategories ----

    /** Authenticated (citizen form and staff): active subcategories of one category. */
    @GetMapping("/subcategories")
    public ResponseEntity<ApiResponse<List<com.scims.service.SubcategoryService.View>>> activeSubcategories(@RequestParam Long categoryId) {
        return ResponseEntity.ok(ApiResponse.success(subcategoryService.list(categoryId, true)));
    }

    @GetMapping("/{id}/subcategories")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<com.scims.service.SubcategoryService.View>>> allSubcategories(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(subcategoryService.list(id, false)));
    }

    @PostMapping("/{id}/subcategories")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<com.scims.service.SubcategoryService.View>> createSubcategory(@PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Subcategory created", subcategoryService.create(id, body.get("name"))));
    }

    @PutMapping("/subcategories/{subId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<com.scims.service.SubcategoryService.View>> updateSubcategory(@PathVariable Long subId, @RequestBody java.util.Map<String, Object> body) {
        Object a = body.get("active");
        return ResponseEntity.ok(ApiResponse.success("Subcategory updated", subcategoryService.update(subId,
                body.get("name") == null ? null : String.valueOf(body.get("name")), a == null ? null : Boolean.valueOf(String.valueOf(a)))));
    }
}
