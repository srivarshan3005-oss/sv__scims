package com.scims.service;

import com.scims.entity.Subcategory;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.CategoryRepository;
import com.scims.repository.SubcategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SubcategoryService {
    public record View(Long id, Long categoryId, String name, boolean active) {}

    private final SubcategoryRepository repository;
    private final CategoryRepository categoryRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<View> list(Long categoryId, boolean activeOnly) {
        List<Subcategory> rows = activeOnly ? repository.findByCategoryIdAndActiveTrueOrderByName(categoryId) : repository.findByCategoryIdOrderByName(categoryId);
        return rows.stream().map(SubcategoryService::view).toList();
    }

    @Transactional
    public View create(Long categoryId, String name) {
        categoryRepository.findById(categoryId).orElseThrow(() -> new ResourceNotFoundException("Category", categoryId));
        String n = clean(name);
        if (repository.existsByCategoryIdAndNameIgnoreCase(categoryId, n)) throw new BadRequestException("That subcategory already exists.");
        Subcategory s = new Subcategory();
        s.setCategoryId(categoryId); s.setName(n);
        s = repository.save(s);
        auditService.record("SUBCATEGORY_CREATED", "SUBCATEGORY", s.getId(), null, n);
        return view(s);
    }

    @Transactional
    public View update(Long id, String name, Boolean active) {
        Subcategory s = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Subcategory", id));
        if (name != null) {
            String n = clean(name);
            if (!n.equalsIgnoreCase(s.getName()) && repository.existsByCategoryIdAndNameIgnoreCase(s.getCategoryId(), n))
                throw new BadRequestException("That subcategory already exists.");
            s.setName(n);
        }
        if (active != null) s.setActive(active);
        s = repository.save(s);
        auditService.record("SUBCATEGORY_UPDATED", "SUBCATEGORY", s.getId(), null, s.getName() + (s.isActive() ? "" : " (inactive)"));
        return view(s);
    }

    /** Validates the subcategory a citizen picked: it must be active and belong to the chosen category. Null stays null. */
    @Transactional(readOnly = true)
    public Long requireValid(Long subcategoryId, Long categoryId) {
        if (subcategoryId == null) return null;
        return repository.findByIdAndCategoryId(subcategoryId, categoryId).filter(Subcategory::isActive)
                .orElseThrow(() -> new BadRequestException("That subcategory does not belong to the chosen category.")).getId();
    }

    @Transactional(readOnly = true)
    public String nameOf(Long id) {
        return id == null ? null : repository.findById(id).map(Subcategory::getName).orElse(null);
    }

    static String clean(String name) {
        String n = name == null ? "" : name.trim();
        if (n.length() < 2 || n.length() > 100) throw new BadRequestException("Subcategory name must be 2 to 100 characters.");
        return n;
    }

    private static View view(Subcategory s) { return new View(s.getId(), s.getCategoryId(), s.getName(), s.isActive()); }
}
