package com.scims.service;

import com.scims.entity.Department;
import com.scims.entity.EnrollmentInvitation;
import com.scims.entity.Role;
import com.scims.entity.User;
import com.scims.exception.BadRequestException;
import com.scims.exception.ResourceNotFoundException;
import com.scims.repository.DepartmentRepository;
import com.scims.repository.EnrollmentInvitationRepository;
import com.scims.repository.RoleRepository;
import com.scims.repository.UserRepository;
import com.scims.util.PasswordPolicy;
import com.scims.util.TokenHasher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

/**
 * Admin and Sub Admin enrollment. There is no public sign-up for staff and no approval queue:
 *  - a Super Admin creates an invitation that fixes the ROLE and (for Sub Admins) the DEPARTMENT on the server;
 *  - the enrollee only supplies name, e-mail, password and phone. Any role/department in the request is ignored;
 *  - the very first Admin is created with a one-time bootstrap token printed once in the server log
 *    (only while no active Admin exists), or with the SEED_ADMIN_* environment variables.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class EnrollmentService {
    public record Created(Long id, String token, String role, Long departmentId, LocalDateTime expiresAt, boolean emailed) {}
    public record Info(String role, String departmentName, String invitedEmail, LocalDateTime expiresAt) {}
    public record InvitationView(Long id, String role, String departmentName, String invitedEmail, LocalDateTime createdAt,
                                 LocalDateTime expiresAt, String status) {}

    private final EnrollmentInvitationRepository invitations;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final MailService mailService;

    @Value("${app.enrollment.invite-hours:72}") private long inviteHours = 72;
    @Value("${app.enrollment.bootstrap-enabled:true}") private boolean bootstrapEnabled = true;
    @Value("${app.public-url:http://localhost:3000}") private String publicUrl = "http://localhost:3000";

    /** SHA-256 of the one-time bootstrap token, held in memory only. */
    private volatile String bootstrapHash;

    @EventListener(ApplicationReadyEvent.class)
    public void announceBootstrap() {
        if (!bootstrapEnabled || userRepository.countActiveAdmins() > 0) return;
        String raw = TokenHasher.newToken();
        bootstrapHash = TokenHasher.sha256(raw);
        log.warn("=====================================================================");
        log.warn("No active Admin exists. First-Admin bootstrap token (shown once, valid until this server stops):");
        log.warn("{}", raw);
        log.warn("Open {}/admin/enroll and choose 'First Admin setup'.", publicUrl);
        log.warn("=====================================================================");
    }

    @Transactional
    public Created invite(Long creatorId, String roleName, Long departmentId, String email) {
        if (!"ROLE_ADMIN".equals(roleName) && !"ROLE_SUB_ADMIN".equals(roleName)) throw new BadRequestException("Role must be Admin or Sub Admin.");
        Department dept = null;
        final Long deptId = "ROLE_SUB_ADMIN".equals(roleName) ? departmentId : null;
        if ("ROLE_SUB_ADMIN".equals(roleName)) {
            if (deptId == null) throw new BadRequestException("A Sub Admin invitation needs a department.");
            dept = departmentRepository.findById(deptId).orElseThrow(() -> new ResourceNotFoundException("Department", deptId));
            if (!Boolean.TRUE.equals(dept.getIsActive())) throw new BadRequestException("That department is not active.");
        }
        String normalized = email == null || email.isBlank() ? null : email.trim().toLowerCase(Locale.ROOT);
        if (normalized != null && userRepository.existsByEmail(normalized)) throw new BadRequestException("An account with that e-mail already exists.");
        String raw = TokenHasher.newToken();
        EnrollmentInvitation i = new EnrollmentInvitation();
        i.setTokenHash(TokenHasher.sha256(raw)); i.setRoleName(roleName); i.setDepartmentId(deptId);
        i.setInvitedEmail(normalized); i.setCreatedBy(creatorId);
        i.setCreatedAt(LocalDateTime.now()); i.setExpiresAt(LocalDateTime.now().plusHours(Math.max(1, inviteHours)));
        invitations.save(i);
        boolean emailed = false;
        if (normalized != null) {
            emailed = mailService.send(normalized, "You are invited to SCIMS",
                    "You have been invited to join SCIMS as " + ("ROLE_ADMIN".equals(roleName) ? "an Admin" : "a Sub Admin (" + dept.getName() + ")")
                            + ".\nComplete your enrollment (valid " + inviteHours + " hours):\n" + publicUrl
                            + ("ROLE_ADMIN".equals(roleName) ? "/admin/enroll" : "/subadmin/enroll") + "?token=" + raw);
        }
        auditService.record("ENROLLMENT_INVITED", "INVITATION", i.getId(), null, roleName + (deptId != null ? " dept=" + deptId : ""));
        return new Created(i.getId(), raw, roleName, deptId, i.getExpiresAt(), emailed);
    }

    @Transactional(readOnly = true)
    public Info describe(String rawToken) {
        EnrollmentInvitation i = find(rawToken);
        String dept = i.getDepartmentId() == null ? null : departmentRepository.findById(i.getDepartmentId()).map(Department::getName).orElse(null);
        return new Info(i.getRoleName(), dept, i.getInvitedEmail(), i.getExpiresAt());
    }

    /** @param expectedRole the portal the person is using; the invitation must be for exactly that role. */
    @Transactional
    public User enroll(String rawToken, String expectedRole, String fullName, String email, String password, String phone) {
        EnrollmentInvitation i = find(rawToken);
        if (!i.getRoleName().equals(expectedRole)) throw new BadRequestException("This invitation is for a different account type.");
        String mail = email.trim().toLowerCase(Locale.ROOT);
        if (i.getInvitedEmail() != null && !i.getInvitedEmail().equalsIgnoreCase(mail)) throw new BadRequestException("Use the e-mail address the invitation was sent to.");
        if (userRepository.existsByEmail(mail)) throw new BadRequestException("Email is already registered.");
        requirePolicy(password, mail, fullName);
        Role role = roleRepository.findByName(i.getRoleName()).orElseThrow(() -> new BadRequestException("Role not found."));
        Department dept = i.getDepartmentId() == null ? null : departmentRepository.findById(i.getDepartmentId())
                .orElseThrow(() -> new BadRequestException("The department no longer exists."));
        User u = userRepository.save(User.builder().fullName(fullName.trim()).email(mail).password(passwordEncoder.encode(password))
                .phone(phone == null || phone.isBlank() ? null : phone.trim()).isActive(true).role(role).department(dept)
                .preferredLanguage("en").emailVerified(i.getInvitedEmail() != null).build());
        if (invitations.consume(i.getId(), u.getId(), LocalDateTime.now()) != 1) throw new BadRequestException("This invitation has already been used or has expired.");
        auditService.recordAs(u.getId(), mail, "ENROLLED_" + i.getRoleName().substring(5), "USER", u.getId(), null,
                i.getDepartmentId() == null ? null : "dept=" + i.getDepartmentId());
        return u;
    }

    /** First-Admin setup. Works only while NO active Admin exists and only with the token printed at startup. */
    @Transactional
    public synchronized User bootstrapAdmin(String rawToken, String fullName, String email, String password, String phone) {
        String expected = bootstrapHash;
        if (expected == null || userRepository.countActiveAdmins() > 0 || !TokenHasher.sameHash(expected, TokenHasher.sha256(rawToken == null ? "" : rawToken)))
            throw new BadRequestException("The setup token is invalid or first-Admin setup is no longer available.");
        String mail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(mail)) throw new BadRequestException("Email is already registered.");
        requirePolicy(password, mail, fullName);
        Role role = roleRepository.findByName("ROLE_ADMIN").orElseThrow(() -> new BadRequestException("Role not found."));
        User u = userRepository.save(User.builder().fullName(fullName.trim()).email(mail).password(passwordEncoder.encode(password))
                .phone(phone == null || phone.isBlank() ? null : phone.trim()).isActive(true).role(role)
                .preferredLanguage("en").emailVerified(false).build());
        bootstrapHash = null;   // single use
        auditService.recordAs(u.getId(), mail, "BOOTSTRAP_ADMIN_CREATED", "USER", u.getId(), null, null);
        return u;
    }

    @Transactional(readOnly = true)
    public boolean bootstrapAvailable() { return bootstrapHash != null && userRepository.countActiveAdmins() == 0; }

    @Transactional(readOnly = true)
    public List<InvitationView> list() {
        LocalDateTime now = LocalDateTime.now();
        return invitations.findTop100ByOrderByCreatedAtDesc().stream().map(i -> new InvitationView(i.getId(), i.getRoleName(),
                i.getDepartmentId() == null ? null : departmentRepository.findById(i.getDepartmentId()).map(Department::getName).orElse(null),
                i.getInvitedEmail(), i.getCreatedAt(), i.getExpiresAt(),
                i.getUsedAt() != null ? "USED" : i.getRevokedAt() != null ? "REVOKED" : i.getExpiresAt().isBefore(now) ? "EXPIRED" : "ACTIVE")).toList();
    }

    @Transactional
    public void revoke(Long id) {
        EnrollmentInvitation i = invitations.findById(id).orElseThrow(() -> new ResourceNotFoundException("Invitation", id));
        if (i.getUsedAt() != null) throw new BadRequestException("That invitation was already used.");
        i.setRevokedAt(LocalDateTime.now());
        invitations.save(i);
        auditService.record("ENROLLMENT_REVOKED", "INVITATION", id, null, null);
    }

    private EnrollmentInvitation find(String raw) {
        return invitations.findByTokenHash(TokenHasher.sha256(raw == null ? "" : raw))
                .filter(i -> i.isUsable(LocalDateTime.now()))
                .orElseThrow(() -> new BadRequestException("This invitation is invalid, already used or has expired."));
    }

    private void requirePolicy(String password, String email, String fullName) {
        List<String> weak = PasswordPolicy.violations(password, email, fullName);
        if (!weak.isEmpty()) throw new BadRequestException(PasswordPolicy.describe(weak));
    }
}
