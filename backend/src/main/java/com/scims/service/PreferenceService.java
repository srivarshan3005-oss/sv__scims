package com.scims.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.scims.entity.SavedFilter;
import com.scims.entity.UserPreference;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.SavedFilterRepository;
import com.scims.repository.UserPreferenceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** Saved complaint filters and dashboard widget layout. Everything is keyed to the authenticated user's id. */
@Service
@RequiredArgsConstructor
public class PreferenceService {
    public static final Set<String> SCOPES = Set.of("ADMIN_COMPLAINTS", "SUBADMIN_COMPLAINTS", "CITIZEN_COMPLAINTS", "ADMIN_MAP", "SUBADMIN_MAP");
    private static final int MAX_PER_SCOPE = 20;
    private static final Pattern KEY = Pattern.compile("^[A-Za-z]{1,30}$");
    private static final Pattern WIDGET = Pattern.compile("^[a-z][a-z_]{0,29}$");

    public record FilterView(Long id, String scope, String name, Map<String, Object> filter) {}
    public record Layout(List<String> order, List<String> hidden) {}

    private final SavedFilterRepository filters;
    private final UserPreferenceRepository prefs;
    private final ObjectMapper mapper;

    /** Accepts only a flat object of short scalar values, so nothing executable or oversized can be stored. */
    static Map<String, Object> checkFilter(JsonNode node) {
        if (node == null || !node.isObject() || node.size() > 12) throw new BadRequestException("A filter must be an object with at most 12 fields");
        Map<String, Object> out = new LinkedHashMap<>();
        node.fields().forEachRemaining(e -> {
            if (!KEY.matcher(e.getKey()).matches()) throw new BadRequestException("Invalid filter field name");
            JsonNode v = e.getValue();
            if (v.isTextual()) { if (v.asText().length() > 100) throw new BadRequestException("Filter value too long"); out.put(e.getKey(), v.asText()); }
            else if (v.isBoolean()) out.put(e.getKey(), v.asBoolean());
            else if (v.isNumber()) out.put(e.getKey(), v.numberValue());
            else if (!v.isNull()) throw new BadRequestException("Filter values must be text, numbers or true/false");
        });
        return out;
    }

    @Transactional(readOnly = true)
    public List<FilterView> list(Long userId, String scope) {
        requireScope(scope);
        return filters.findByUserIdAndScopeOrderByNameAsc(userId, scope).stream().map(this::view).collect(Collectors.toList());
    }

    @Transactional
    public FilterView save(Long userId, String scope, String name, JsonNode filter) {
        requireScope(scope);
        String n = name == null ? "" : name.trim();
        if (n.length() < 1 || n.length() > 60) throw new BadRequestException("Name must be 1 to 60 characters");
        Map<String, Object> clean = checkFilter(filter);
        String json;
        try { json = mapper.writeValueAsString(clean); } catch (Exception e) { throw new BadRequestException("Invalid filter"); }
        if (json.length() > 2000) throw new BadRequestException("Filter is too large");
        if (filters.existsByUserIdAndScopeAndName(userId, scope, n)) throw new BadRequestException("You already have a saved filter with this name");
        if (filters.countByUserIdAndScope(userId, scope) >= MAX_PER_SCOPE) throw new BadRequestException("You can keep at most " + MAX_PER_SCOPE + " saved filters here");
        SavedFilter f = new SavedFilter();
        f.setUserId(userId); f.setScope(scope); f.setName(n); f.setFilterJson(json);
        return view(filters.save(f));
    }

    @Transactional
    public void delete(Long userId, Long id) {
        SavedFilter f = filters.findByIdAndUserId(id, userId).orElseThrow(() -> new ResourceNotFoundException("Saved filter", id));
        filters.delete(f);
    }

    private static void requireScope(String scope) { if (scope == null || !SCOPES.contains(scope)) throw new BadRequestException("Unknown filter scope"); }

    @SuppressWarnings("unchecked")
    private FilterView view(SavedFilter f) {
        try { return new FilterView(f.getId(), f.getScope(), f.getName(), mapper.readValue(f.getFilterJson(), Map.class)); }
        catch (Exception e) { return new FilterView(f.getId(), f.getScope(), f.getName(), Map.of()); }
    }

    static List<String> checkWidgetIds(List<String> ids, String what) {
        if (ids == null) return List.of();
        if (ids.size() > 20) throw new BadRequestException("Too many widgets in " + what);
        LinkedHashSet<String> out = new LinkedHashSet<>();
        for (String id : ids) {
            if (id == null || !WIDGET.matcher(id).matches()) throw new BadRequestException("Invalid widget id");
            out.add(id);
        }
        return new ArrayList<>(out);
    }

    @Transactional(readOnly = true)
    public Layout layout(Long userId) {
        UserPreference p = prefs.findById(userId).orElse(null);
        if (p == null || p.getDashboardLayout() == null) return new Layout(List.of(), List.of());
        try { return mapper.readValue(p.getDashboardLayout(), Layout.class); } catch (Exception e) { return new Layout(List.of(), List.of()); }
    }

    @Transactional
    public Layout saveLayout(Long userId, Layout in) {
        Layout clean = new Layout(checkWidgetIds(in == null ? null : in.order(), "order"), checkWidgetIds(in == null ? null : in.hidden(), "hidden"));
        UserPreference p = prefs.findById(userId).orElseGet(() -> { UserPreference n = new UserPreference(); n.setUserId(userId); return n; });
        try { p.setDashboardLayout(mapper.writeValueAsString(clean)); } catch (Exception e) { throw new BadRequestException("Invalid layout"); }
        prefs.save(p);
        return clean;
    }

    @Transactional
    public void resetLayout(Long userId) { prefs.findById(userId).ifPresent(prefs::delete); }
}
