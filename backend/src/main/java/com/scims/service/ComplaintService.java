package com.scims.service;

import com.scims.dto.request.ComplaintRequest;
import com.scims.dto.request.StatusUpdateRequest;
import com.scims.dto.response.ComplaintResponse;
import com.scims.dto.response.MapPointResponse;
import com.scims.dto.response.PageResponse;
import org.springframework.web.multipart.MultipartFile;

public interface ComplaintService {

    ComplaintResponse createComplaint(ComplaintRequest request, MultipartFile image, Long userId);

    ComplaintResponse getComplaintById(Long id, Long requestingUserId, String role);

    PageResponse<ComplaintResponse> getComplaintsByUser(Long userId, int page, int size);

    PageResponse<ComplaintResponse> getAllComplaints(String status, Long categoryId,
                                                     String search, int page, int size);

    /**
     * Same filters as getAllComplaints but scoped to a single department —
     * used by Sub Admins, who must only see complaints routed to their
     * own department.
     */
    PageResponse<ComplaintResponse> getComplaintsByDepartment(Long departmentId, String status,
                                                     Long categoryId, String search,
                                                     int page, int size);

    /** Filtered, paged list used by Super Admin and (with a forced department) Sub Admin screens. */
    PageResponse<ComplaintResponse> searchComplaints(ComplaintFilter filter, int page, int size);

    /** Marker data for the staff map; capped, with a flag when more complaints matched than were returned. */
    MapPointResponse.Page mapPoints(ComplaintFilter filter, int limit);

    /** Map markers for the citizen's own complaints only. */
    MapPointResponse.Page citizenMapPoints(Long citizenId, int limit);

    ComplaintResponse updateStatus(Long complaintId, StatusUpdateRequest request, Long adminId);

    void deleteComplaint(Long complaintId, Long userId, String role);

    ComplaintResponse assignComplaint(Long complaintId, Long assigneeId, Long actorId);

    /** Citizen asks for a RESOLVED/CLOSED complaint to be looked at again (within the reopen window). */
    ComplaintResponse reopenComplaint(Long complaintId, String reason, Long citizenId);

    /** Citizen confirms the fix: RESOLVED -> CLOSED. */
    ComplaintResponse confirmResolution(Long complaintId, Long citizenId);

    ComplaintResponse submitFeedback(Long complaintId, int rating, String comment, Long citizenId);
}
