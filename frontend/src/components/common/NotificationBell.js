import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { notificationAPI } from '../../api';
import { useI18n } from '../../i18n/I18n';

/** Polls the unread count (every 60 s, only while the tab is visible). */
export default function NotificationBell() {
  const [count, setCount] = useState(0);
  const { t } = useI18n();
  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      notificationAPI.unreadCount().then(r => alive && setCount(r.data.data.count)).catch(() => {});
    };
    load();
    const id = setInterval(load, 60000);
    document.addEventListener('visibilitychange', load);
    return () => { alive = false; clearInterval(id); document.removeEventListener('visibilitychange', load); };
  }, []);
  return (
    <Link to="/notifications" className="icon-btn position-relative" aria-label={count ? t('notif.ariaUnread', { n: count }) : t('nav.notifications')}>
      <i className="bi bi-bell"></i>
      {count > 0 && <span className="notif-dot" aria-hidden="true">{count > 9 ? '9+' : count}</span>}
    </Link>
  );
}
