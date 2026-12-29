import React, { useEffect, useState } from 'react';
import { fetchBlobUrl } from '../../api';
import { useI18n } from '../../i18n/I18n';

/** Loads a protected image with the user's token and shows a placeholder if it cannot be loaded. */
export default function SecureImage({ path, alt = '', className, style }) {
  const { t } = useI18n();
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url; let cancelled = false;
    setSrc(null); setFailed(false);
    if (!path) return undefined;
    fetchBlobUrl(path)
      .then(u => { if (cancelled) URL.revokeObjectURL(u); else { url = u; setSrc(u); } })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [path]);

  if (failed) return <div className="text-muted small"><i className="bi bi-image me-1"></i>{alt || t('common.imageUnavailable')}</div>;
  if (!src) return <div className="skeleton" style={{ height: 120, borderRadius: 12, ...style }} aria-busy="true" />;
  return <img src={src} alt={alt} className={className} style={style} />;
}
