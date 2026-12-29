import React from 'react';
import { getStatusClass, getPriorityClass } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

export function StatusBadge({ status }) {
  const { t } = useI18n();
  if (!status) return null;
  return (
    <span className={`status-badge ${getStatusClass(status)}`}>
      {t(`status.${status}`)}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const { t } = useI18n();
  if (!priority) return null;
  return (
    <span className={`priority-badge ${getPriorityClass(priority)}`}>
      {t(`priority.${priority}`)}
    </span>
  );
}
