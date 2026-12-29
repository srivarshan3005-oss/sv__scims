import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './utils/AuthContext';
import { AdminRoute, CitizenRoute, SubAdminRoute, PublicRoute } from './components/auth/PrivateRoute';

// Pages
import LandingPage     from './pages/LandingPage';
import LoginPage       from './pages/LoginPage';
import RegisterPage    from './pages/RegisterPage';
import PortalChooser   from './pages/auth/PortalChooser';
import EnrollPage      from './pages/auth/EnrollPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage  from './pages/auth/ResetPasswordPage';
import VerifyEmailPage    from './pages/auth/VerifyEmailPage';
import AccountPage        from './pages/AccountPage';
import AdminInvitations   from './pages/admin/AdminInvitations';
import AdminServiceAreas  from './pages/admin/AdminServiceAreas';
import AdminSystem        from './pages/admin/AdminSystem';
import { AdminStaff, MyActivity } from './pages/admin/StaffPages';
import NotFoundPage    from './pages/NotFoundPage';
import SettingsPage    from './pages/SettingsPage';
import NotificationsPage from './pages/NotificationsPage';
import ReportsPage     from './pages/ReportsPage';
import StatusReportPage from './pages/StatusReportPage';
import HelpPage        from './pages/HelpPage';
import AdminAuditLog   from './pages/admin/AdminAuditLog';
import AdminSlaSettings from './pages/admin/AdminSlaSettings';
import AdminAnnouncements from './pages/admin/AdminAnnouncements';
import AdminSurveys from './pages/admin/AdminSurveys';
import AdminRetention from './pages/admin/AdminRetention';
import CitizenSurveys from './pages/citizen/CitizenSurveys';
import StaffMapPage from './pages/staff/StaffMapPage';
import CitizenMap from './pages/citizen/CitizenMap';
import PublicAreaSummary from './pages/PublicAreaSummary';
import { PrivateRoute } from './components/auth/PrivateRoute';

// Citizen Pages
import CitizenDashboard    from './pages/citizen/CitizenDashboard';
import ComplaintForm       from './pages/citizen/ComplaintForm';
import ComplaintList       from './pages/citizen/ComplaintList';
import ComplaintTrack      from './pages/citizen/ComplaintTrack';
import ProfilePage         from './pages/citizen/ProfilePage';

// Admin Pages
import AdminDashboard      from './pages/admin/AdminDashboard';
import AdminComplaints     from './pages/admin/AdminComplaints';
import AdminComplaintView  from './pages/admin/AdminComplaintView';
import AdminUsers          from './pages/admin/AdminUsers';
import AdminCategories     from './pages/admin/AdminCategories';
import AdminDepartments    from './pages/admin/AdminDepartments';
import AdminSubAdmins      from './pages/admin/AdminSubAdmins';

// Sub Admin Pages
import SubAdminDashboard     from './pages/subadmin/SubAdminDashboard';
import SubAdminComplaints    from './pages/subadmin/SubAdminComplaints';
import SubAdminComplaintView from './pages/subadmin/SubAdminComplaintView';

function App() {
  return (
    <AuthProvider>
      <Router basename={process.env.PUBLIC_URL}>
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/area-summary" element={<PublicAreaSummary />} />
          <Route path="/login"    element={<PublicRoute><PortalChooser /></PublicRoute>} />
          <Route path="/register" element={<Navigate to="/citizen/register" replace />} />
          <Route path="/citizen/login"    element={<PublicRoute><LoginPage portal="CITIZEN" /></PublicRoute>} />
          <Route path="/citizen/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
          <Route path="/admin/login"      element={<PublicRoute><LoginPage portal="ADMIN" /></PublicRoute>} />
          <Route path="/admin/enroll"     element={<PublicRoute><EnrollPage portal="ADMIN" /></PublicRoute>} />
          <Route path="/subadmin/login"   element={<PublicRoute><LoginPage portal="SUB_ADMIN" /></PublicRoute>} />
          <Route path="/subadmin/enroll"  element={<PublicRoute><EnrollPage portal="SUB_ADMIN" /></PublicRoute>} />
          <Route path="/forgot-password"  element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
          <Route path="/reset-password"   element={<ResetPasswordPage />} />
          <Route path="/verify-email"     element={<VerifyEmailPage />} />

          {/* Citizen */}
          <Route path="/citizen/dashboard" element={<CitizenRoute><CitizenDashboard /></CitizenRoute>} />
          <Route path="/citizen/complaints" element={<CitizenRoute><ComplaintList /></CitizenRoute>} />
          <Route path="/citizen/complaints/new" element={<CitizenRoute><ComplaintForm /></CitizenRoute>} />
          <Route path="/citizen/complaints/:id" element={<CitizenRoute><ComplaintTrack /></CitizenRoute>} />
          <Route path="/citizen/profile" element={<CitizenRoute><ProfilePage /></CitizenRoute>} />

          {/* Super Admin */}
          <Route path="/admin/dashboard"   element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/complaints"  element={<AdminRoute><AdminComplaints /></AdminRoute>} />
          <Route path="/admin/complaints/:id" element={<AdminRoute><AdminComplaintView /></AdminRoute>} />
          <Route path="/admin/users"       element={<AdminRoute><AdminUsers /></AdminRoute>} />
          <Route path="/admin/categories"  element={<AdminRoute><AdminCategories /></AdminRoute>} />
          <Route path="/admin/departments" element={<AdminRoute><AdminDepartments /></AdminRoute>} />
          <Route path="/admin/subadmins"   element={<AdminRoute><AdminSubAdmins /></AdminRoute>} />

          {/* Sub Admin — department-scoped complaint management */}
          <Route path="/subadmin/dashboard"      element={<SubAdminRoute><SubAdminDashboard /></SubAdminRoute>} />
          <Route path="/subadmin/complaints"     element={<SubAdminRoute><SubAdminComplaints /></SubAdminRoute>} />
          <Route path="/subadmin/complaints/:id" element={<SubAdminRoute><SubAdminComplaintView /></SubAdminRoute>} />

          {/* Settings: every signed-in role */}
          <Route path="/notifications" element={<PrivateRoute><NotificationsPage /></PrivateRoute>} />
          <Route path="/help" element={<PrivateRoute><HelpPage /></PrivateRoute>} />
          <Route path="/admin/reports" element={<AdminRoute><ReportsPage /></AdminRoute>} />
          <Route path="/admin/reports/pending" element={<AdminRoute><StatusReportPage kind="pending" /></AdminRoute>} />
          <Route path="/admin/reports/resolved" element={<AdminRoute><StatusReportPage kind="resolved" /></AdminRoute>} />
          <Route path="/admin/sla" element={<AdminRoute><AdminSlaSettings /></AdminRoute>} />
          <Route path="/admin/audit" element={<AdminRoute><AdminAuditLog /></AdminRoute>} />
          <Route path="/admin/map" element={<AdminRoute><StaffMapPage role="admin" /></AdminRoute>} />
          <Route path="/subadmin/map" element={<SubAdminRoute><StaffMapPage role="subadmin" /></SubAdminRoute>} />
          <Route path="/admin/announcements" element={<AdminRoute><AdminAnnouncements /></AdminRoute>} />
          <Route path="/admin/surveys" element={<AdminRoute><AdminSurveys /></AdminRoute>} />
          <Route path="/admin/retention" element={<AdminRoute><AdminRetention /></AdminRoute>} />
          <Route path="/citizen/map" element={<CitizenRoute><CitizenMap /></CitizenRoute>} />
          <Route path="/citizen/surveys" element={<CitizenRoute><CitizenSurveys /></CitizenRoute>} />
          <Route path="/subadmin/reports" element={<SubAdminRoute><ReportsPage /></SubAdminRoute>} />
          <Route path="/subadmin/reports/pending" element={<SubAdminRoute><StatusReportPage kind="pending" /></SubAdminRoute>} />
          <Route path="/subadmin/reports/resolved" element={<SubAdminRoute><StatusReportPage kind="resolved" /></SubAdminRoute>} />
          <Route path="/account" element={<PrivateRoute><AccountPage /></PrivateRoute>} />
          <Route path="/admin/service-areas" element={<AdminRoute><AdminServiceAreas /></AdminRoute>} />
          <Route path="/admin/staff" element={<AdminRoute><AdminStaff /></AdminRoute>} />
          <Route path="/subadmin/activity" element={<SubAdminRoute><MyActivity /></SubAdminRoute>} />
          <Route path="/admin/system" element={<AdminRoute><AdminSystem /></AdminRoute>} />
          <Route path="/admin/invitations" element={<AdminRoute><AdminInvitations /></AdminRoute>} />
          <Route path="/settings" element={<PrivateRoute><SettingsPage /></PrivateRoute>} />

          {/* Fallback */}
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
