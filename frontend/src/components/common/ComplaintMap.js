/**
 * ComplaintMap: the one map component used everywhere (citizen tracking, Super Admin / Sub Admin dashboards,
 * complaint detail pages, the staff map explorer and the public area summary).
 *
 * OpenStreetMap tiles + Leaflet/React-Leaflet. Improvements over the first version:
 *  - bundled SVG pins (no third-party CDN images); status = colour, priority = size/ring/"!", overdue = dashed
 *  - grid clustering (utils/geo.js) so thousands of points stay responsive; clusters zoom in, or list their
 *    complaints when they cannot be separated any further
 *  - accuracy circle only for genuine GPS readings; manual / adjusted pins are labelled as such
 *  - Reset view, full-screen, legend, loading / tile-failure / empty states, and an accessible table alternative
 *  - no coordinates are ever invented: with no valid location the map shows an explanatory empty state
 */
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, Tooltip, Polyline, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import { useI18n } from '../../i18n/I18n';
import { TILE_URL, TILE_ATTRIBUTION, MAX_ZOOM } from '../map/mapConfig';
import { pinIcon, clusterIcon, pinSvg } from '../map/mapIcons';
import { googleMapsDirections } from '../../utils/navLinks';
import {
  hasLocation, clusterItems, boundsOf, showAccuracyCircle, accuracyBand, formatCoordinates, osmLink, STATUS_COLOURS,
} from '../../utils/geo';

const STATUSES = ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'REJECTED', 'CLOSED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

function sourceKey(c) { return c.locationSource ? `map.source.${c.locationSource}` : null; }

function FitBounds({ items, maxZoom, resetToken }) {
  const map = useMap();
  const signature = useMemo(() => items.map((i) => `${i.latitude},${i.longitude}`).join('|'), [items]);
  useEffect(() => {
    const b = boundsOf(items);
    if (!b) return;
    if (b.south === b.north && b.west === b.east) {
      map.setView([b.south, b.west], Math.min(maxZoom, MAX_ZOOM), { animate: false });
    } else {
      map.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [40, 40], maxZoom, animate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature, maxZoom, resetToken]);
  return null;
}

function Details({ c, detailPath, t }) {
  const path = detailPath ? detailPath(c) : null;
  const band = accuracyBand(c.gpsAccuracy);
  return (
    <div className="scims-popup">
      <strong>{c.referenceNumber || `#${c.id}`}</strong>
      <div className="scims-popup-title">{c.title}</div>
      <div className="scims-popup-meta">
        <span>{t(`status.${c.status}`)}</span> · <span>{t(`priority.${c.priority}`)}</span>
        {c.overdue && <> · <span className="text-danger">{t('map.overdue')}</span></>}
      </div>
      {c.categoryName && <div className="small text-muted">{c.categoryName}{c.departmentName ? ` · ${c.departmentName}` : ''}</div>}
      {c.location && <div className="small">{c.location}</div>}
      {c.landmark && <div className="small text-muted">{t('map.landmark')}: {c.landmark}</div>}
      <div className="small text-muted">
        {sourceKey(c) ? t(sourceKey(c)) : t('map.source.UNKNOWN')}
        {c.locationSource === 'GPS' && c.gpsAccuracy != null && <> · ±{Math.round(c.gpsAccuracy)} m ({t(`map.band.${band}`)})</>}
      </div>
      <div className="small text-muted">{formatCoordinates(c.latitude, c.longitude, 5)}</div>
      <div className="d-flex gap-2 mt-1 flex-wrap">
        {path && <Link to={path} className="small fw-semibold">{t('map.viewDetails')}</Link>}
        <a href={osmLink(c.latitude, c.longitude)} target="_blank" rel="noreferrer noopener" className="small">{t('map.openOsm')}</a>
        <a href={googleMapsDirections(c.latitude, c.longitude)} target="_blank" rel="noreferrer noopener" className="small">{t('nav.google')}</a>
      </div>
    </div>
  );
}

function Markers({ items, clusterOn, detailPath, onZoom, t }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => { setZoom(map.getZoom()); if (onZoom) onZoom(map.getZoom()); } });
  const groups = useMemo(
    () => (clusterOn ? clusterItems(items, zoom) : items.map((i) => ({ key: `i${i.id}`, latitude: i.latitude, longitude: i.longitude, count: 1, items: [i] }))),
    [items, zoom, clusterOn],
  );
  const drawCircles = items.length <= 40;
  return (
    <>
      {groups.map((g) => {
        if (g.count === 1) {
          const c = g.items[0];
          return (
            <React.Fragment key={g.key}>
              <Marker position={[c.latitude, c.longitude]} icon={pinIcon(c.status, c.priority, c.overdue)} title={`${c.referenceNumber || c.id}: ${c.title}`} alt={c.title}>
                <Popup maxWidth={280}><Details c={c} detailPath={detailPath} t={t} /></Popup>
              </Marker>
              {drawCircles && showAccuracyCircle(c.locationSource, c.gpsAccuracy) && (
                <Circle center={[c.latitude, c.longitude]} radius={c.gpsAccuracy}
                  pathOptions={{ color: STATUS_COLOURS[c.status] || '#2563eb', fillOpacity: 0.08, weight: 1 }} />
              )}
            </React.Fragment>
          );
        }
        const b = boundsOf(g.items);
        const separable = zoom < map.getMaxZoom() && !(b.south === b.north && b.west === b.east);
        return (
          <Marker key={g.key} position={[g.latitude, g.longitude]} icon={clusterIcon(g.count)}
            title={t('map.clusterTitle', { n: g.count })} alt={t('map.clusterTitle', { n: g.count })}
            eventHandlers={separable ? { click: () => map.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [50, 50], maxZoom: map.getMaxZoom() }) } : undefined}>
            {!separable && (
              <Popup maxWidth={320}>
                <div className="scims-popup" style={{ maxHeight: 220, overflowY: 'auto' }}>
                  <strong>{t('map.clusterTitle', { n: g.count })}</strong>
                  <ul className="list-unstyled mb-0 mt-1">
                    {g.items.slice(0, 25).map((c) => (
                      <li key={c.id} className="mb-2 border-bottom pb-1"><Details c={c} detailPath={detailPath} t={t} /></li>
                    ))}
                  </ul>
                  {g.items.length > 25 && <div className="small text-muted">{t('map.moreHidden', { n: g.items.length - 25 })}</div>}
                </div>
              </Popup>
            )}
          </Marker>
        );
      })}
    </>
  );
}

function AreaCircles({ areas, t }) {
  const max = Math.max(1, ...areas.map((a) => a.total));
  return areas.map((a) => (
    <Circle key={`${a.latitude}:${a.longitude}`} center={[a.latitude, a.longitude]} radius={560}
      pathOptions={{ color: '#7c3aed', weight: 1, fillColor: '#7c3aed', fillOpacity: 0.12 + 0.5 * (a.total / max) }}>
      <Tooltip sticky>{t('map.areaTip', { total: a.total, open: a.open, resolved: a.resolved })}</Tooltip>
    </Circle>
  ));
}

function Legend({ t }) {
  return (
    <details className="scims-legend">
      <summary>{t('map.legend')}</summary>
      <div className="small fw-semibold mt-1">{t('map.legend.status')}</div>
      <ul className="list-unstyled mb-1">
        {STATUSES.map((s) => (
          <li key={s}><span className="scims-dot" style={{ background: STATUS_COLOURS[s] }} aria-hidden="true" />{t(`status.${s}`)}</li>
        ))}
      </ul>
      <div className="small fw-semibold">{t('map.legend.priority')}</div>
      <ul className="list-unstyled mb-1">
        {PRIORITIES.map((p) => (
          <li key={p} className="d-flex align-items-center gap-2">
            <span dangerouslySetInnerHTML={{ __html: pinSvg('PENDING', p, false).html.replace(/width="\d+"/, 'width="14"').replace(/height="\d+"/, 'height="19"') }} />
            {t(`priority.${p}`)}
          </li>
        ))}
      </ul>
      <div className="small text-muted">{t('map.legend.note')}</div>
    </details>
  );
}

export default function ComplaintMap({
  complaints = [], areas = [], height = '360px', zoom = 16, cluster = true, detailPath = null,
  showLegend = true, loading = false, error = '', onRetry = null, allowFullscreen = true, showList = true,
  emptyKey = 'map.empty.single', route = null, origin = null,
}) {
  const { t } = useI18n();
  const items = useMemo(() => complaints.filter(hasLocation), [complaints]);
  const [map, setMap] = useState(null);
  const [full, setFull] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [tiles, setTiles] = useState({ ok: 0, failed: 0 });
  const tileRef = useRef(null);

  useEffect(() => { if (map) setTimeout(() => map.invalidateSize(), 60); }, [map, full]);
  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setFull(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [full]);

  const retryTiles = useCallback(() => {
    setTiles({ ok: 0, failed: 0 });
    if (tileRef.current) tileRef.current.redraw();
  }, []);

  const tileHandlers = useMemo(() => ({
    tileload: () => setTiles((s) => (s.ok > 200 ? s : { ...s, ok: s.ok + 1 })),
    tileerror: () => setTiles((s) => ({ ...s, failed: s.failed + 1 })),
  }), []);

  const noData = items.length === 0 && areas.length === 0;
  if (error) {
    return (
      <div className="scims-map-state" style={{ height }} role="alert">
        <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
        <span>{error}</span>
        {onRetry && <button type="button" className="btn btn-sm btn-outline-primary" onClick={onRetry}>{t('common.retry')}</button>}
      </div>
    );
  }
  if (loading && noData) {
    return (
      <div className="scims-map-state" style={{ height }} role="status">
        <span className="spinner-border spinner-border-sm" aria-hidden="true"></span><span>{t('map.loading')}</span>
      </div>
    );
  }
  if (noData) {
    return (
      <div className="scims-map-state" style={{ height }}>
        <i className="bi bi-geo-slash" aria-hidden="true"></i>
        <span>{t(emptyKey)}</span>
      </div>
    );
  }

  const tilesFailing = tiles.failed >= 4 && tiles.ok === 0;
  const first = items[0] || areas[0];
  return (
    <div className={`scims-map-wrap ${full ? 'is-full' : ''}`} style={full ? undefined : { height: 'auto' }}>
      <div className="scims-map-toolbar" role="toolbar" aria-label={t('map.toolbar')}>
        <button type="button" className="btn btn-sm btn-light" onClick={() => setResetToken((n) => n + 1)}>
          <i className="bi bi-arrows-angle-contract" aria-hidden="true"></i> {t('map.reset')}
        </button>
        {allowFullscreen && (
          <button type="button" className="btn btn-sm btn-light" onClick={() => setFull((f) => !f)} aria-pressed={full}>
            <i className={`bi ${full ? 'bi-fullscreen-exit' : 'bi-fullscreen'}`} aria-hidden="true"></i> {full ? t('map.exitFull') : t('map.fullscreen')}
          </button>
        )}
        {showList && items.length > 0 && (
          <button type="button" className="btn btn-sm btn-light" onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen}>
            <i className="bi bi-list-ul" aria-hidden="true"></i> {listOpen ? t('map.hideList') : t('map.showList')}
          </button>
        )}
        {loading && <span className="small text-muted ms-1"><span className="spinner-border spinner-border-sm" aria-hidden="true"></span> {t('map.updating')}</span>}
      </div>

      <div className="scims-map-canvas" style={{ height: full ? '100%' : height }} role="region" aria-label={t('map.aria')}>
        <MapContainer ref={setMap} center={[first.latitude, first.longitude]} zoom={zoom} maxZoom={MAX_ZOOM}
          scrollWheelZoom={full} style={{ height: '100%', width: '100%', zIndex: 0 }}>
          <TileLayer ref={tileRef} attribution={TILE_ATTRIBUTION} url={TILE_URL} maxZoom={MAX_ZOOM} eventHandlers={tileHandlers} />
          <FitBounds items={items.length ? items : areas} maxZoom={zoom} resetToken={resetToken} />
          <Markers items={items} clusterOn={cluster && items.length > 1} detailPath={detailPath} t={t} />
          {areas.length > 0 && <AreaCircles areas={areas} t={t} />}
          {route && route.length > 1 && <Polyline positions={route} pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.8 }} />}
          {origin && <Circle center={[origin.latitude, origin.longitude]} radius={8} pathOptions={{ color: '#16a34a', fillOpacity: 0.9 }} />}
        </MapContainer>
        {tilesFailing && (
          <div className="scims-map-banner" role="alert">
            <i className="bi bi-wifi-off" aria-hidden="true"></i> {t('map.tilesFailed')}
            <button type="button" className="btn btn-sm btn-outline-light ms-2" onClick={retryTiles}>{t('common.retry')}</button>
          </div>
        )}
        {showLegend && items.length > 0 && <Legend t={t} />}
      </div>

      {listOpen && (
        <div className="table-responsive mt-2">
          <table className="table table-sm align-middle mb-0">
            <caption className="visually-hidden">{t('map.listCaption')}</caption>
            <thead><tr>
              <th scope="col">{t('map.col.ref')}</th><th scope="col">{t('map.col.title')}</th><th scope="col">{t('map.col.status')}</th>
              <th scope="col">{t('map.col.priority')}</th><th scope="col">{t('map.col.location')}</th><th scope="col">{t('map.col.precision')}</th>
            </tr></thead>
            <tbody>
              {items.slice(0, 200).map((c) => {
                const p = detailPath ? detailPath(c) : null;
                return (
                  <tr key={c.id}>
                    <td>{p ? <Link to={p}>{c.referenceNumber || `#${c.id}`}</Link> : (c.referenceNumber || `#${c.id}`)}</td>
                    <td>{c.title}</td><td>{t(`status.${c.status}`)}</td><td>{t(`priority.${c.priority}`)}</td>
                    <td>{formatCoordinates(c.latitude, c.longitude, 5)}</td>
                    <td>{c.locationSource === 'GPS' && c.gpsAccuracy != null ? `±${Math.round(c.gpsAccuracy)} m` : t(sourceKey(c) || 'map.source.UNKNOWN')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {items.length > 200 && <div className="small text-muted">{t('map.moreHidden', { n: items.length - 200 })}</div>}
        </div>
      )}
    </div>
  );
}
