import React, { useState } from 'react';
import { useI18n } from '../../i18n/I18n';
import { fetchRoute } from '../../utils/geocode';
import { formatDistance, formatDuration, stepKey } from '../../utils/routeFormat';
import {
  googleMapsPlace, googleMapsDirections, appleMapsDirections, appleMapsPlace, APPLE_MODES, coordinateText, isAppleDevice,
} from '../../utils/navLinks';

const MODES = ['driving', 'walking', 'cycling'];

/**
 * Directions to a complaint location.
 *  - The route, distance and time come from the routing provider (via the backend). Nothing is estimated here.
 *  - The person's position is read once, on request, from the browser (permission prompt) and is not stored.
 *  - External links (Google Maps, Apple Maps, copy, share) use only the complaint's real coordinates.
 */
export default function DirectionsPanel({ destination, onRoute, onOrigin }) {
  const { t } = useI18n();
  const [mode, setMode] = useState('driving');
  const [state, setState] = useState({ phase: 'idle' });   // idle | locating | routing | done | error
  const [copied, setCopied] = useState(false);
  const { latitude, longitude } = destination;

  const reset = (next) => { setState(next); if (onRoute) onRoute(null); if (onOrigin) onOrigin(null); };

  const go = () => {
    if (!navigator.geolocation) { reset({ phase: 'error', key: 'nav.err.nogeo' }); return; }
    setState({ phase: 'locating' });
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const origin = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setState({ phase: 'routing' });
      const r = await fetchRoute(origin, { latitude, longitude }, mode);
      if (!r.available) {
        reset({ phase: 'error', key: r.reason === 'NO_ROUTE' ? 'nav.err.noroute' : 'nav.err.provider' });
        return;
      }
      setState({ phase: 'done', route: r });
      if (onRoute) onRoute(r.geometry);
      if (onOrigin) onOrigin(origin);
    }, (err) => {
      reset({ phase: 'error', key: err && err.code === 1 ? 'nav.err.denied' : 'nav.err.locate' });
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(coordinateText(latitude, longitude)); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch (e) { /* clipboard unavailable: the coordinates are visible on screen anyway */ }
  };

  const share = async () => {
    const url = googleMapsPlace(latitude, longitude);
    if (navigator.share) { try { await navigator.share({ title: t('nav.shareTitle'), url }); } catch (e) { /* cancelled */ } }
    else { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch (e) { /* ignore */ } }
  };

  const apple = APPLE_MODES.includes(mode) ? appleMapsDirections(latitude, longitude, mode) : null;
  const busy = state.phase === 'locating' || state.phase === 'routing';

  return (
    <section className="px-3 py-2 border-top small" aria-label={t('nav.title')}>
      <div className="fw-semibold mb-1"><i className="bi bi-signpost-split me-1" aria-hidden="true"></i>{t('nav.title')}</div>
      <div className="btn-group btn-group-sm mb-2" role="group" aria-label={t('nav.mode')}>
        {MODES.map((m) => (
          <button key={m} type="button" className={`btn ${mode === m ? 'btn-primary' : 'btn-outline-primary'}`} aria-pressed={mode === m}
            onClick={() => { setMode(m); if (state.phase === 'done') reset({ phase: 'idle' }); }}>{t(`nav.mode.${m}`)}</button>
        ))}
      </div>
      <div className="mb-2">
        <button type="button" className="btn btn-sm btn-primary" onClick={go} disabled={busy}>
          {busy ? t(state.phase === 'locating' ? 'nav.locating' : 'nav.routing') : t('nav.go')}
        </button>
        <div className="text-muted mt-1">{t('nav.privacy')}</div>
      </div>
      {state.phase === 'error' && <div className="alert alert-warning py-2" role="alert">{t(state.key)}</div>}
      {state.phase === 'done' && (
        <div data-testid="route-summary">
          <div className="fw-semibold">{formatDistance(state.route.distanceM)} · {formatDuration(state.route.durationS)}</div>
          <div className="text-muted">{t('nav.providerNote', { provider: 'OpenStreetMap / OSRM' })}</div>
          <ol className="mt-2 ps-3 mb-2">
            {state.route.steps.map((s, i) => (
              <li key={i}>{t(stepKey(s))}{s.name ? ` ${t('route.on')} ${s.name}` : ''}{s.distanceM > 0 ? ` (${formatDistance(s.distanceM)})` : ''}</li>
            ))}
          </ol>
        </div>
      )}
      <div className="d-flex flex-wrap gap-2 mt-2">
        <a className="btn btn-sm btn-outline-secondary" href={googleMapsDirections(latitude, longitude, mode)} target="_blank" rel="noreferrer noopener">
          <i className="bi bi-google me-1" aria-hidden="true"></i>{t('nav.google')}
        </a>
        {apple && (
          <a className={`btn btn-sm ${isAppleDevice() ? 'btn-outline-primary' : 'btn-outline-secondary'}`} href={apple} target="_blank" rel="noreferrer noopener">
            <i className="bi bi-apple me-1" aria-hidden="true"></i>{t('nav.apple')}
          </a>
        )}
        {!apple && <a className="btn btn-sm btn-outline-secondary" href={appleMapsPlace(latitude, longitude)} target="_blank" rel="noreferrer noopener">{t('nav.applePlace')}</a>}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={copy}>{copied ? t('nav.copied') : t('nav.copy')}</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={share}>{t('nav.share')}</button>
      </div>
      {mode === 'cycling' && <div className="text-muted mt-1">{t('nav.appleNoCycling')}</div>}
    </section>
  );
}
