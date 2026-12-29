/**
 * LocationPicker: capture a complaint location without ever inventing one.
 *  - "Use my GPS": high-accuracy watchPosition for a few seconds, keeping the best reading (reported accuracy shown)
 *  - click the map or drag the pin to place / correct the position (marked as manual or GPS-adjusted)
 *  - latitude/longitude fields as a keyboard- and screen-reader-friendly alternative
 *  - the empty map is only a view; nothing is selected until the person acts
 * value: { latitude, longitude, accuracy, source: 'GPS'|'MANUAL'|'GPS_ADJUSTED'|'SEARCH', capturedAt: ISO string } | null
 *
 * autoDetect: ask the browser for the real position as soon as the picker mounts (the browser shows its own permission prompt).
 * onAddress({displayName, locality, postalCode, provider} | null): called with the reverse-geocoded address of the current point.
 *   null means the provider had no address or could not be reached; nothing is ever made up.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useI18n } from '../../i18n/I18n';
import { reverseGeocode, searchPlaces } from '../../utils/geocode';
import { TILE_URL, TILE_ATTRIBUTION, MAX_ZOOM, DEFAULT_VIEW_CENTER, DEFAULT_VIEW_ZOOM } from './mapConfig';
import { pickerIcon } from './mapIcons';
import {
  validateCoordinates, accuracyBand, showAccuracyCircle, betterReading, geoErrorKind, formatCoordinates,
} from '../../utils/geo';

const WATCH_MS = 12000;      // how long we keep improving the reading
const GOOD_ENOUGH_M = 15;    // stop early once a reading is this precise

function Recenter({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.setView([target.latitude, target.longitude], Math.max(map.getZoom(), 17), { animate: true });
  }, [map, target]);
  return null;
}

function ClickToPlace({ onPlace }) {
  useMapEvents({ click: (e) => onPlace(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function LocationPicker({ value, onChange, height = '320px', autoDetect = false, onAddress, lang = 'en' }) {
  const { t } = useI18n();
  const [addr, setAddr] = useState({ state: 'idle', text: '' });   // idle | loading | ok | none | unavailable
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);                     // null | { loading } | { places, reason }
  const autoStarted = useRef(false);
  const [status, setStatus] = useState('idle');      // idle | requesting | done | denied | unavailable | timeout | insecure
  const [following, setFollowing] = useState(false);   // opt-in live updates (off by default)
  const [live, setLive] = useState(null);            // best accuracy so far while requesting
  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [recenter, setRecenter] = useState(null);
  const watchId = useRef(null);
  const timer = useRef(null);
  const best = useRef(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onAddressRef = useRef(onAddress);
  onAddressRef.current = onAddress;

  // Resolve the address of whatever point is selected (debounced so dragging the pin does not hammer the provider).
  const lat = value ? value.latitude : null;
  const lng = value ? value.longitude : null;
  useEffect(() => {
    if (lat == null || lng == null) { setAddr({ state: 'idle', text: '' }); return undefined; }
    let cancelled = false;
    setAddr({ state: 'loading', text: '' });
    const timer = setTimeout(async () => {
      const r = await reverseGeocode(lat, lng, lang);
      if (cancelled) return;
      const place = r.available && r.places && r.places[0] ? r.places[0] : null;
      if (place) { setAddr({ state: 'ok', text: place.displayName }); if (onAddressRef.current) onAddressRef.current(place); }
      else { setAddr({ state: r.available ? 'none' : 'unavailable', text: '' }); if (onAddressRef.current) onAddressRef.current(null); }
    }, 500);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [lat, lng, lang]);

  const stopWatch = useCallback(() => {
    if (watchId.current != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setFollowing(false);
  }, []);
  useEffect(() => stopWatch, [stopWatch]);

  useEffect(() => {
    if (value) { setLatText(String(value.latitude)); setLngText(String(value.longitude)); }
    else { setLatText(''); setLngText(''); }
  }, [value]);

  const finish = useCallback(() => {
    stopWatch();
    if (best.current) {
      const r = best.current;
      const v = {
        latitude: r.latitude, longitude: r.longitude, accuracy: r.accuracy,
        source: 'GPS', capturedAt: new Date(r.timestamp || Date.now()).toISOString(),
      };
      onChange(v);
      setRecenter(v);
      setStatus('done');
    }
  }, [onChange, stopWatch]);

  const requestGps = useCallback(() => {
    setFieldError('');
    if (typeof window !== 'undefined' && window.isSecureContext === false) { setStatus('insecure'); return; }
    if (!navigator.geolocation) { setStatus('unavailable'); return; }
    stopWatch();
    best.current = null;
    setLive(null);
    setStatus('requesting');
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        if (!validateCoordinates(latitude, longitude).ok) return;       // ignore nonsense fixes instead of storing them
        best.current = betterReading(best.current, { latitude, longitude, accuracy, timestamp: pos.timestamp });
        setLive(best.current.accuracy);
        if (accuracy <= GOOD_ENOUGH_M) finish();
      },
      (err) => {
        if (best.current) { finish(); return; }
        stopWatch();
        setStatus(geoErrorKind(err.code));
      },
      { enableHighAccuracy: true, timeout: WATCH_MS + 3000, maximumAge: 0 },
    );
    timer.current = setTimeout(() => {
      if (best.current) finish();
      else { stopWatch(); setStatus('timeout'); }
    }, WATCH_MS);
  }, [finish, stopWatch]);

  // Live updates, only when the person switches them on. Small movements (< 10 m) are ignored so the address is not re-resolved constantly.
  const toggleFollow = useCallback((on) => {
    if (!on) { stopWatch(); return; }
    if (typeof window !== 'undefined' && window.isSecureContext === false) { setStatus('insecure'); return; }
    if (!navigator.geolocation) { setStatus('unavailable'); return; }
    stopWatch();
    setFollowing(true);
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        if (!validateCoordinates(latitude, longitude).ok) return;
        const prev = valueRef.current;
        if (prev && prev.source === 'GPS') {
          const dy = (latitude - prev.latitude) * 111320;
          const dx = (longitude - prev.longitude) * 111320 * Math.cos((latitude * Math.PI) / 180);
          if (Math.hypot(dx, dy) < 10) return;
        }
        const v = { latitude, longitude, accuracy, source: 'GPS', capturedAt: new Date(pos.timestamp || Date.now()).toISOString() };
        onChange(v); setRecenter(v); setStatus('done');
      },
      (err) => { stopWatch(); setStatus(geoErrorKind(err.code)); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );
  }, [onChange, stopWatch]);

  // Automatic detection: once, when the form opens, and only if nothing has been chosen yet.
  useEffect(() => {
    if (!autoDetect || autoStarted.current || valueRef.current) return;
    autoStarted.current = true;
    requestGps();
  }, [autoDetect, requestGps]);

  const place = useCallback((lat, lng) => {
    const rounded = { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) };
    if (!validateCoordinates(rounded.latitude, rounded.longitude).ok) return;
    stopWatch();
    const prev = valueRef.current;
    const source = prev && (prev.source === 'GPS' || prev.source === 'GPS_ADJUSTED') ? 'GPS_ADJUSTED' : 'MANUAL';
    onChange({ ...rounded, accuracy: null, source, capturedAt: new Date().toISOString() });
    setStatus('done');
  }, [onChange, stopWatch]);

  const applyTyped = () => {
    const check = validateCoordinates(latText.trim() === '' ? null : Number(latText), lngText.trim() === '' ? null : Number(lngText));
    if (!check.ok) { setFieldError(t(`map.err.${check.code}`)); return; }
    setFieldError('');
    place(Number(latText), Number(lngText));
    setRecenter({ latitude: Number(latText), longitude: Number(lngText) });
  };

  // The search box is a div with a button, never a form element: this picker sits inside the complaint form,
  // and a nested form would submit the whole complaint when someone presses Search.
  const runSearch = async (e) => {
    if (e) e.preventDefault();
    if (query.trim().length < 3) return;
    setResults({ loading: true });
    const r = await searchPlaces(query.trim(), lang);
    setResults({ places: r.places || [], reason: r.reason, available: r.available });
  };

  const pickResult = (p) => {
    stopWatch();
    onChange({ latitude: Number(p.latitude.toFixed(6)), longitude: Number(p.longitude.toFixed(6)), accuracy: null, source: 'SEARCH', capturedAt: new Date().toISOString() });
    setRecenter({ latitude: p.latitude, longitude: p.longitude });
    setStatus('done');
    setResults(null);
  };

  const clear = () => { stopWatch(); setStatus('idle'); setLive(null); setFieldError(''); onChange(null); };
  const icon = useMemo(() => pickerIcon(), []);
  const band = value ? accuracyBand(value.accuracy) : 'UNKNOWN';
  const center = value ? [value.latitude, value.longitude] : DEFAULT_VIEW_CENTER;

  return (
    <div className="scims-picker">
      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={requestGps} disabled={status === 'requesting'}>
          <i className="bi bi-crosshair" aria-hidden="true"></i> {value && value.source !== 'MANUAL' ? t('map.gps.retry') : t('map.gps.use')}
        </button>
        {status === 'requesting' && (
          <span className="small text-muted" role="status">
            <span className="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
            {live == null ? t('map.gps.waiting') : t('map.gps.improving', { m: Math.round(live) })}
            <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={finish} disabled={live == null}>{t('map.gps.useNow')}</button>
          </span>
        )}
        {value && <button type="button" className="btn btn-link btn-sm text-danger p-0" onClick={clear}>{t('map.remove')}</button>}
      </div>

      <div className="form-check form-switch small mb-2">
        <input className="form-check-input" type="checkbox" id="scims-follow" checked={following} onChange={(e) => toggleFollow(e.target.checked)} />
        <label className="form-check-label" htmlFor="scims-follow">{t('map.follow')}</label>
        <div className="text-muted">{t('map.follow.help')}</div>
      </div>

      {['denied', 'unavailable', 'timeout', 'insecure'].includes(status) && (
        <div className="alert alert-warning py-2 small" role="alert">
          <i className="bi bi-geo-slash me-1" aria-hidden="true"></i>{t(`map.gps.${status}`)} {t('map.gps.manualHint')}
        </div>
      )}

      {value && (
        <div className="small mb-2" aria-live="polite">
          <span className={`badge ${value.source === 'GPS' ? 'bg-success' : 'bg-secondary'} me-2`} data-testid="location-source">{t(`map.source.${value.source}`)}</span>
          <span className="text-muted">{formatCoordinates(value.latitude, value.longitude)}</span>
          {value.source === 'GPS' && value.accuracy != null && (
            <div className={band === 'POOR' ? 'text-danger' : band === 'FAIR' ? 'text-warning' : 'text-success'}>
              ±{Math.round(value.accuracy)} m ({t(`map.band.${band}`)}). {band === 'POOR' && t('map.gps.poorAdvice')}
            </div>
          )}
          <div className="text-muted">{t('map.gps.limits')}</div>
        </div>
      )}
      {!value && <div className="small text-muted mb-2">{t('map.picker.none')}</div>}
      {value && (
        <div className="small mb-2" aria-live="polite" data-testid="resolved-address">
          <i className="bi bi-geo-alt me-1" aria-hidden="true"></i>
          {addr.state === 'loading' && <span className="text-muted">{t('map.addr.loading')}</span>}
          {addr.state === 'ok' && <span>{addr.text}</span>}
          {addr.state === 'none' && <span className="text-muted">{t('map.addr.none')}</span>}
          {addr.state === 'unavailable' && <span className="text-muted">{t('map.addr.unavailable')}</span>}
        </div>
      )}
      <div className="input-group input-group-sm mb-2" role="search">
        <label className="visually-hidden" htmlFor="scims-addr-search">{t('map.search.label')}</label>
        <input id="scims-addr-search" className="form-control" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('map.search.ph')} maxLength={200}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); runSearch(); } }} />
        <button className="btn btn-outline-secondary" type="button" onClick={() => runSearch()} disabled={query.trim().length < 3}><i className="bi bi-search" aria-hidden="true"></i> {t('map.search.go')}</button>
      </div>
      {results && results.loading && <div className="small text-muted mb-2" role="status">{t('map.search.loading')}</div>}
      {results && !results.loading && (
        <div className="mb-2" role="region" aria-label={t('map.search.results')}>
          {results.available === false && <div className="alert alert-warning py-2 small">{t('map.search.unavailable')}</div>}
          {results.available !== false && results.places.length === 0 && <div className="small text-muted">{t('map.search.none')}</div>}
          {results.places.length > 0 && (
            <ul className="list-group list-group-flush small">
              {results.places.map((p, i) => (
                <li key={`${p.latitude},${p.longitude},${i}`} className="list-group-item list-group-item-action py-1">
                  <button type="button" className="btn btn-link btn-sm text-start p-0" onClick={() => pickResult(p)}>{p.displayName}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="scims-map-canvas" style={{ height }} role="region" aria-label={t('map.picker.aria')}>
        <MapContainer center={center} zoom={value ? 17 : DEFAULT_VIEW_ZOOM} maxZoom={MAX_ZOOM} scrollWheelZoom style={{ height: '100%', width: '100%', zIndex: 0 }}>
          <TileLayer attribution={TILE_ATTRIBUTION} url={TILE_URL} maxZoom={MAX_ZOOM} />
          <ClickToPlace onPlace={place} />
          <Recenter target={recenter} />
          {value && (
            <>
              <Marker position={[value.latitude, value.longitude]} icon={icon} draggable title={t('map.pin.title')} alt={t('map.pin.title')}
                eventHandlers={{ dragend: (e) => { const ll = e.target.getLatLng(); place(ll.lat, ll.lng); } }} />
              {showAccuracyCircle(value.source, value.accuracy) && (
                <Circle center={[value.latitude, value.longitude]} radius={value.accuracy} pathOptions={{ color: '#7c3aed', weight: 1, fillOpacity: 0.08 }} />
              )}
            </>
          )}
        </MapContainer>
      </div>
      <div className="form-text">{t('map.picker.help')}</div>

      <fieldset className="mt-2">
        <legend className="form-label small mb-1">{t('map.typed.title')}</legend>
        <div className="row g-2 align-items-end">
          <div className="col-5">
            <label className="form-label small mb-0" htmlFor="scims-lat">{t('map.lat')}</label>
            <input id="scims-lat" className={`form-control form-control-sm ${fieldError ? 'is-invalid' : ''}`} inputMode="decimal" value={latText}
              onChange={(e) => setLatText(e.target.value)} aria-describedby={fieldError ? 'scims-coord-err' : undefined} />
          </div>
          <div className="col-5">
            <label className="form-label small mb-0" htmlFor="scims-lng">{t('map.lng')}</label>
            <input id="scims-lng" className={`form-control form-control-sm ${fieldError ? 'is-invalid' : ''}`} inputMode="decimal" value={lngText}
              onChange={(e) => setLngText(e.target.value)} />
          </div>
          <div className="col-2 d-grid">
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={applyTyped}>{t('map.typed.apply')}</button>
          </div>
        </div>
        {fieldError && <div id="scims-coord-err" className="text-danger small" role="alert">{fieldError}</div>}
      </fieldset>
    </div>
  );
}
