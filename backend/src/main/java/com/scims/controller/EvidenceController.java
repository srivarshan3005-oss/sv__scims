package com.scims.controller;

import com.scims.entity.Complaint;
import com.scims.entity.ComplaintImage;
import com.scims.entity.User;
import com.scims.exception.ResourceNotFoundException;
import com.scims.exception.UnauthorizedException;
import com.scims.repository.ComplaintImageRepository;
import com.scims.repository.UserRepository;
import com.scims.security.UserDetailsImpl;
import com.scims.service.AuditService;
import com.scims.service.FileUploadService;
import com.scims.util.ImageSniffer;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Authenticated, ownership/department-checked access to uploaded images. Nothing under uploads/ is public. */
@RestController
@RequestMapping("/files")
@PreAuthorize("isAuthenticated()")
@RequiredArgsConstructor
public class EvidenceController {
    private final ComplaintImageRepository imageRepository;
    private final UserRepository userRepository;
    private final FileUploadService fileUploadService;
    private final AuditService auditService;

    /** Pure decision so it can be unit-tested: admin any; citizen own; sub admin own department only. */
    public static boolean canViewComplaint(String role, Long userId, Long userDepartmentId, Long ownerId, Long complaintDepartmentId) {
        if ("ROLE_ADMIN".equals(role)) return true;
        if ("ROLE_CITIZEN".equals(role)) return userId != null && userId.equals(ownerId);
        if ("ROLE_SUB_ADMIN".equals(role)) return userDepartmentId != null && userDepartmentId.equals(complaintDepartmentId);
        return false;
    }

    @GetMapping("/complaints/{imageId}")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> complaintImage(@PathVariable Long imageId, @AuthenticationPrincipal UserDetailsImpl user)
            throws IOException {
        ComplaintImage img = imageRepository.findById(imageId).orElseThrow(() -> new ResourceNotFoundException("Image", imageId));
        Complaint c = img.getComplaint();
        String role = user.getAuthorities().iterator().next().getAuthority();
        Long compDept = c.getDepartment() != null ? c.getDepartment().getId() : null;
        if (!canViewComplaint(role, user.getId(), user.getDepartmentId(), c.getUser().getId(), compDept)) {
            // 404 rather than 403 so ids cannot be probed
            throw new ResourceNotFoundException("Image", imageId);
        }
        ResponseEntity<byte[]> out = serve(img.getImagePath());
        if (!c.getUser().getId().equals(user.getId())) {
            auditService.record("EVIDENCE_VIEWED", "COMPLAINT", c.getId(), null, "image=" + imageId);
        }
        return out;
    }

    @GetMapping("/profile/{userId}")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> profileImage(@PathVariable Long userId, @AuthenticationPrincipal UserDetailsImpl viewer)
            throws IOException {
        boolean admin = viewer.getAuthorities().iterator().next().getAuthority().equals("ROLE_ADMIN");
        if (!admin && !viewer.getId().equals(userId)) throw new UnauthorizedException("Not allowed");
        User u = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("User", userId));
        if (u.getProfileImage() == null) throw new ResourceNotFoundException("Profile image", userId);
        return serve(u.getProfileImage());
    }

    private ResponseEntity<byte[]> serve(String stored) throws IOException {
        Path path = fileUploadService.resolveStored(stored);
        if (path == null) throw new ResourceNotFoundException("File", 0L);
        byte[] bytes = Files.readAllBytes(path);
        String mime = ImageSniffer.detect(bytes);
        if (mime == null) throw new ResourceNotFoundException("File", 0L);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(mime))
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(bytes);
    }
}
