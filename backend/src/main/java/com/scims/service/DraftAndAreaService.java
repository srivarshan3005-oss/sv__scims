package com.scims.service;

import com.scims.entity.ComplaintDraft;
import com.scims.entity.Department;
import com.scims.entity.DepartmentServiceArea;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.ComplaintDraftRepository;
import com.scims.repository.DepartmentRepository;
import com.scims.repository.DepartmentServiceAreaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/** Server-side complaint drafts (one per citizen) and department service areas (bounding boxes). */
@Service
@RequiredArgsConstructor
public class DraftAndAreaService {
    public static final int MAX_DRAFT_BYTES = 20_000;
    public record AreaView(Long id, Long departmentId, String name, double minLat, double maxLat, double minLng, double maxLng, boolean active) {}
    public record AreaInput(String name, double minLat, double maxLat, double minLng, double maxLng, Boolean active) {}
    public record Suggestion(Long departmentId, String departmentName, String areaName) {}

    private final ComplaintDraftRepository drafts;
    private final DepartmentServiceAreaRepository areas;
    private final DepartmentRepository departments;

    @Transactional(readOnly = true)
    public Optional<String> getDraft(Long userId) { return drafts.findById(userId).map(ComplaintDraft::getPayload); }

    @Transactional
    public void saveDraft(Long userId, String json) {
        if (json == null || json.isBlank()) throw new BadRequestException("Draft is empty.");
        if (json.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_DRAFT_BYTES) throw new BadRequestException("Draft is too large.");
        ComplaintDraft d = drafts.findById(userId).orElseGet(() -> { ComplaintDraft n = new ComplaintDraft(); n.setUserId(userId); return n; });
        d.setPayload(json);
        drafts.save(d);
    }

    @Transactional
    public void deleteDraft(Long userId) { drafts.findById(userId).ifPresent(drafts::delete); }

    // ---- service areas ----

    static void validate(AreaInput in) {
        if (in.name() == null || in.name().isBlank() || in.name().length() > 100) throw new BadRequestException("Area name is required (max 100 characters).");
        if (!(in.minLat() >= -90 && in.maxLat() <= 90 && in.minLng() >= -180 && in.maxLng() <= 180 && in.minLat() < in.maxLat() && in.minLng() < in.maxLng()))
            throw new BadRequestException("Bounding box is invalid: min must be below max, latitude within -90..90, longitude within -180..180.");
    }

    @Transactional(readOnly = true)
    public List<AreaView> listAreas(Long departmentId) {
        return areas.findByDepartmentIdOrderByName(departmentId).stream().map(DraftAndAreaService::view).toList();
    }

    @Transactional
    public AreaView createArea(Long departmentId, AreaInput in) {
        validate(in);
        departments.findById(departmentId).orElseThrow(() -> new ResourceNotFoundException("Department", departmentId));
        DepartmentServiceArea a = new DepartmentServiceArea();
        a.setDepartmentId(departmentId); apply(a, in);
        return view(areas.save(a));
    }

    @Transactional
    public AreaView updateArea(Long id, AreaInput in) {
        validate(in);
        DepartmentServiceArea a = areas.findById(id).orElseThrow(() -> new ResourceNotFoundException("Service area", id));
        apply(a, in);
        return view(areas.save(a));
    }

    @Transactional
    public void deleteArea(Long id) {
        areas.delete(areas.findById(id).orElseThrow(() -> new ResourceNotFoundException("Service area", id)));
    }

    /** Rule-based (not AI): departments whose configured service area contains the point. */
    @Transactional(readOnly = true)
    public List<Suggestion> suggest(double lat, double lng) {
        return areas.findByActiveTrue().stream().filter(a -> a.contains(lat, lng)).map(a -> {
            String dn = departments.findById(a.getDepartmentId()).map(Department::getName).orElse(null);
            return new Suggestion(a.getDepartmentId(), dn, a.getName());
        }).toList();
    }

    private static void apply(DepartmentServiceArea a, AreaInput in) {
        a.setName(in.name().trim()); a.setMinLat(in.minLat()); a.setMaxLat(in.maxLat()); a.setMinLng(in.minLng()); a.setMaxLng(in.maxLng());
        a.setActive(in.active() == null || in.active());
    }

    private static AreaView view(DepartmentServiceArea a) {
        return new AreaView(a.getId(), a.getDepartmentId(), a.getName(), a.getMinLat(), a.getMaxLat(), a.getMinLng(), a.getMaxLng(), a.isActive());
    }
}
