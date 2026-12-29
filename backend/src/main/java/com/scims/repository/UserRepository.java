package com.scims.repository;

import com.scims.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    /** Case-insensitive on purpose: MySQL compared e-mails case-insensitively, PostgreSQL does not. */
    @Query("SELECT u FROM User u WHERE LOWER(u.email) = LOWER(:email)")
    Optional<User> findByEmail(@Param("email") String email);

    default boolean existsByEmail(String email) { return findByEmail(email).isPresent(); }

    @Query("SELECT COUNT(u) FROM User u WHERE LOWER(u.email) = LOWER(:email) AND u.id <> :id")
    long countByEmailExcludingId(@Param("email") String email, @Param("id") Long id);

    default boolean existsByEmailAndIdNot(String email, Long id) { return countByEmailExcludingId(email, id) > 0; }

    @Query("SELECT u FROM User u WHERE u.role.name = 'ROLE_SUB_ADMIN' ORDER BY u.fullName")
    java.util.List<User> findAllSubAdmins();

    @Query("SELECT COUNT(u) FROM User u WHERE u.role.name = 'ROLE_ADMIN' AND u.isActive = true")
    long countActiveAdmins();

    @Query("SELECT u FROM User u WHERE u.role.name = 'ROLE_CITIZEN' " +
           "AND (CAST(:search AS string) IS NULL OR (" +
           "LOWER(u.fullName) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%')) " +
           "OR LOWER(u.email) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%'))))")
    Page<User> findAllCitizens(@Param("search") String search, Pageable pageable);

    @Query("SELECT COUNT(u) FROM User u WHERE u.role.name = 'ROLE_CITIZEN' AND u.isActive = true")
    long countActiveCitizens();

    /**
     * Sub Admins, optionally filtered by department and a search term over
     * name/email. departmentId = null means "all departments" (Super Admin
     * view); search = null means "no text filter".
     */
    @Query("SELECT u FROM User u WHERE u.role.name = 'ROLE_SUB_ADMIN' " +
           "AND (:departmentId IS NULL OR u.department.id = :departmentId) " +
           "AND (CAST(:search AS string) IS NULL OR (" +
           "LOWER(u.fullName) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%')) " +
           "OR LOWER(u.email) LIKE LOWER(CONCAT('%',CAST(:search AS string),'%'))))")
    Page<User> findAllSubAdmins(@Param("departmentId") Long departmentId,
                                 @Param("search") String search,
                                 Pageable pageable);

    @Query("SELECT COUNT(u) FROM User u WHERE u.role.name = 'ROLE_SUB_ADMIN' AND u.isActive = true")
    long countActiveSubAdmins();

    @Query("SELECT u FROM User u WHERE u.department.id = :departmentId AND u.role.name = 'ROLE_SUB_ADMIN' AND u.isActive = true")
    java.util.List<User> findActiveSubAdminsByDepartment(@Param("departmentId") Long departmentId);

    @Query("SELECT u FROM User u WHERE u.role.name = 'ROLE_ADMIN' AND u.isActive = true")
    java.util.List<User> findActiveSuperAdmins();
}
