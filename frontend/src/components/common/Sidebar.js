import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../utils/AuthContext';
import { useI18n } from '../../i18n/I18n';

const CITIZEN_LINKS = [
  { to: '/citizen/dashboard',      icon: 'bi-speedometer2',   label: 'nav.dashboard'     },
  { to: '/citizen/complaints',     icon: 'bi-list-ul',         label: 'nav.complaints' },
  { to: '/citizen/complaints/new', icon: 'bi-plus-circle',     label: 'nav.newComplaint' },
  { to: '/citizen/map',            icon: 'bi-geo-alt',         label: 'nav.myMap'      },
  { to: '/citizen/surveys',        icon: 'bi-chat-square-text', label: 'nav.surveys'    },
  { to: '/citizen/profile',        icon: 'bi-person-circle',   label: 'nav.profile'    },
  { to: '/account',                icon: 'bi-shield-lock',     label: 'nav.account'    },
];

const ADMIN_LINKS = [
  { to: '/admin/dashboard',   icon: 'bi-speedometer2',   label: 'nav.dashboard'    },
  { to: '/admin/complaints',  icon: 'bi-clipboard-data', label: 'nav.complaints'   },
  { to: '/admin/map',         icon: 'bi-geo-alt',        label: 'nav.map'          },
  { to: '/admin/departments', icon: 'bi-diagram-3',      label: 'nav.departments'  },
  { to: '/admin/subadmins',   icon: 'bi-person-badge',   label: 'nav.subadmins'   },
  { to: '/admin/invitations', icon: 'bi-envelope-plus',  label: 'nav.invitations' },
  { to: '/admin/service-areas', icon: 'bi-bounding-box', label: 'nav.serviceAreas' },
  { to: '/admin/users',       icon: 'bi-people',         label: 'nav.citizens'     },
  { to: '/admin/categories',  icon: 'bi-tags',           label: 'nav.categories'   },
  { to: '/admin/reports',     icon: 'bi-graph-up',       label: 'nav.reports'      },
  { to: '/admin/sla',         icon: 'bi-hourglass-split', label: 'nav.sla'         },
  { to: '/admin/announcements', icon: 'bi-megaphone',   label: 'nav.announcements' },
  { to: '/admin/surveys',     icon: 'bi-chat-square-text', label: 'nav.surveys'     },
  { to: '/admin/retention',   icon: 'bi-archive',        label: 'nav.retention'    },
  { to: '/admin/audit',       icon: 'bi-journal-check',  label: 'nav.audit'        },
  { to: '/admin/staff',       icon: 'bi-people',         label: 'nav.staff'        },
  { to: '/admin/system',      icon: 'bi-heart-pulse',    label: 'nav.system'       },
  { to: '/account',           icon: 'bi-shield-lock',    label: 'nav.account'      },
];

const SUBADMIN_LINKS = [
  { to: '/subadmin/dashboard',  icon: 'bi-speedometer2',   label: 'nav.dashboard'  },
  { to: '/subadmin/complaints', icon: 'bi-clipboard-data', label: 'nav.complaints' },
  { to: '/subadmin/map',        icon: 'bi-geo-alt',        label: 'nav.map'        },
  { to: '/subadmin/reports',    icon: 'bi-graph-up',       label: 'nav.reports'    },
  { to: '/subadmin/activity',   icon: 'bi-clock-history',  label: 'nav.myActivity' },
  { to: '/account',             icon: 'bi-shield-lock',    label: 'nav.account'    },
];

const ROLE_CONFIG = {
  admin:    { links: ADMIN_LINKS,    home: '/admin/dashboard',    label: 'role.admin', icon: 'bi-shield-fill',      badgeClass: 'role-badge-admin'    },
  subadmin: { links: SUBADMIN_LINKS, home: '/subadmin/dashboard', label: 'role.subadmin', icon: 'bi-person-badge-fill', badgeClass: 'role-badge-subadmin' },
  citizen:  { links: CITIZEN_LINKS,  home: '/citizen/dashboard',  label: 'role.citizen', icon: 'bi-person-fill',      badgeClass: 'role-badge-citizen'  },
};

export default function Sidebar({ role, open = false, onNavigate }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const config = ROLE_CONFIG[role] || ROLE_CONFIG.citizen;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initial = user?.fullName?.[0]?.toUpperCase() || 'U';

  return (
    <nav className={`sidebar ${open ? 'open' : ''}`} onClick={onNavigate} aria-label={t('nav.main')}>
      <NavLink to={config.home} className="sidebar-brand">
        <i className="bi bi-building"></i>
        SCIMS<span>.</span>
      </NavLink>

      <div className="sidebar-nav">
        <div className="sidebar-role-badge">
          <span className={`role-badge ${config.badgeClass}`}>
            <i className={`bi ${config.icon} me-1`}></i>
            {t(config.label)}
          </span>
          {role === 'subadmin' && user?.departmentName && (
            <div className="sidebar-department-name" style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '4px' }}>
              <i className="bi bi-diagram-3 me-1"></i>{user.departmentName}
            </div>
          )}
        </div>

        {config.links.map(link => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <i className={`bi ${link.icon}`}></i>
            {t(link.label)}
          </NavLink>
        ))}
        <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <i className="bi bi-sliders"></i>
          {t('nav.settings')}
        </NavLink>
        <NavLink to="/help" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <i className="bi bi-question-circle"></i>
          {t('nav.help')}
        </NavLink>
      </div>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="sidebar-avatar">{initial}</div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{user?.fullName}</div>
            <div className="sidebar-user-email">{user?.email}</div>
          </div>
        </div>
        <button onClick={handleLogout} className="btn btn-sm w-100 mt-2 btn-logout">
          <i className="bi bi-box-arrow-right me-2"></i>{t('nav.logout')}
        </button>
      </div>
    </nav>
  );
}
