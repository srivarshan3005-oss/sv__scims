import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/common/Layout';
import { complaintAPI, categoryAPI, citizenActionAPI, draftAPI } from '../../api';
import { formatCoordinates } from '../../utils/geo';
import { getErrorMessage } from '../../utils/helpers';
import { useI18n } from '../../i18n/I18n';

// Leaflet is only loaded when the form is opened
const LocationPicker = lazy(() => import('../../components/map/LocationPicker'));

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export default function ComplaintForm() {
    const navigate = useNavigate();
    const { t, lang } = useI18n();
    const [categories, setCategories] = useState([]);
    const [form, setForm] = useState({ title: '', description: '', location: '', landmark: '', categoryId: '', subcategoryId: '', priority: 'MEDIUM' });
    const [subcats, setSubcats] = useState([]);
    const [place, setPlace] = useState(null);      // { latitude, longitude, accuracy, source, capturedAt } | null
    const [image, setImage] = useState(null);
    const [preview, setPreview] = useState(null);
    const [errors, setErrors] = useState({});
    const [apiError, setApiError] = useState('');
    const [loading, setLoading] = useState(false);
    const [catLoading, setCatLoading] = useState(true);
    const [similar, setSimilar] = useState([]);
    const [addrParts, setAddrParts] = useState(null);   // { locality, postalCode, provider } from the geocoder, or null
    const [draftState, setDraftState] = useState('none'); // none | restored | saved
    const autoFilled = useRef('');                       // the address text we put in the field ourselves
    const draftLoaded = useRef(false);

    // Restore a saved draft (text fields only; the location is always captured fresh).
    useEffect(() => {
        draftAPI.get().then(r => {
            const raw = r.data.data && r.data.data.payload;
            if (raw) {
                try {
                    const d = JSON.parse(raw);
                    setForm(f => ({ ...f, title: d.title || '', description: d.description || '', landmark: d.landmark || '',
                        categoryId: d.categoryId || '', priority: PRIORITIES.includes(d.priority) ? d.priority : 'MEDIUM' }));
                    setDraftState('restored');
                } catch (e) { /* ignore a corrupt draft */ }
            }
        }).catch(() => {}).finally(() => { draftLoaded.current = true; });
    }, []);

    // Save the draft shortly after the person stops typing.
    useEffect(() => {
        if (!draftLoaded.current) return undefined;
        if (!form.title.trim() && !form.description.trim()) return undefined;
        const timer = setTimeout(() => {
            draftAPI.save(JSON.stringify({ title: form.title, description: form.description, landmark: form.landmark,
                categoryId: form.categoryId, priority: form.priority })).then(() => setDraftState('saved')).catch(() => {});
        }, 2000);
        return () => clearTimeout(timer);
    }, [form.title, form.description, form.landmark, form.categoryId, form.priority]);

    const discardDraft = () => {
        draftAPI.remove().catch(() => {});
        setForm(f => ({ ...f, title: '', description: '', landmark: '', categoryId: '', priority: 'MEDIUM' }));
        setDraftState('none');
    };

    // The geocoder answered: fill the address field unless the person typed their own text.
    const handleAddress = useCallback((p) => {
        setAddrParts(p ? { locality: p.locality, postalCode: p.postalCode, provider: p.provider } : null);
        if (!p) return;
        setForm(f => {
            if (f.location.trim() && f.location !== autoFilled.current) return f;   // never overwrite what the person typed
            autoFilled.current = p.displayName.slice(0, 255);
            return { ...f, location: autoFilled.current };
        });
    }, []);

    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    useEffect(() => {
        categoryAPI.getActive()
            .then(r => setCategories(r.data.data || []))
            .catch(() => {})
            .finally(() => setCatLoading(false));
    }, []);

    // Privacy-safe duplicate hints (references and status only, never other people's titles)
    // Subcategories of the chosen category (none configured -> the field is simply not shown).
    useEffect(() => {
        setForm(f => (f.subcategoryId ? { ...f, subcategoryId: '' } : f));
        if (!form.categoryId) { setSubcats([]); return undefined; }
        let cancelled = false;
        categoryAPI.subcategories(Number(form.categoryId)).then(r => { if (!cancelled) setSubcats(r.data.data || []); }).catch(() => { if (!cancelled) setSubcats([]); });
        return () => { cancelled = true; };
    }, [form.categoryId]);

    useEffect(() => {
        if (!form.categoryId || form.title.trim().length < 5) { setSimilar([]); return undefined; }
        const timer = setTimeout(() => {
            citizenActionAPI.similar({
                categoryId: Number(form.categoryId), title: form.title, location: form.location,
                latitude: place ? place.latitude : null, longitude: place ? place.longitude : null,
            }).then(r => setSimilar(r.data.data || [])).catch(() => setSimilar([]));
        }, 700);
        return () => clearTimeout(timer);
    }, [form.categoryId, form.title, form.location, place]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
        setErrors(er => ({ ...er, [name]: '' }));
        setApiError('');
    };

    const handleImage = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { setErrors(er => ({ ...er, image: t('cf.err.imgSize') })); return; }
        if (!IMAGE_TYPES.includes(file.type)) { setErrors(er => ({ ...er, image: t('cf.err.imgType') })); return; }
        setImage(file);
        setPreview(URL.createObjectURL(file));
        setErrors(er => ({ ...er, image: '' }));
    };

    const removeImage = () => { setImage(null); setPreview(null); };

    const validate = () => {
        const errs = {};
        if (!form.title.trim()) errs.title = t('cf.err.titleReq');
        else if (form.title.trim().length < 5) errs.title = t('cf.err.titleMin');
        if (!form.description.trim()) errs.description = t('cf.err.descReq');
        else if (form.description.trim().length < 10) errs.description = t('cf.err.descMin');
        if (!form.location.trim() && !place) errs.location = t('cf.err.locReq');
        else if (form.location.trim() && form.location.trim().length < 3) errs.location = t('cf.err.locMin');
        if (!form.categoryId) errs.categoryId = t('cf.err.catReq');
        return errs;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const errs = validate();
        if (Object.keys(errs).length > 0) { setErrors(errs); return; }
        setLoading(true);
        setApiError('');
        try {
            const payload = {
                title: form.title.trim(), description: form.description.trim(),
                // With a map location and no address text, the location field is the coordinates themselves (never an invented address).
                location: form.location.trim() || formatCoordinates(place.latitude, place.longitude),
                locality: place && addrParts ? addrParts.locality : null,
                postalCode: place && addrParts ? addrParts.postalCode : null,
                geocodeProvider: place && addrParts ? addrParts.provider : null,
                landmark: form.landmark.trim() || null, categoryId: Number(form.categoryId), priority: form.priority,
                subcategoryId: form.subcategoryId ? Number(form.subcategoryId) : null,
                // Only what the person actually captured or placed; null when they chose no map location.
                latitude: place ? place.latitude : null,
                longitude: place ? place.longitude : null,
                gpsAccuracy: place && place.source === 'GPS' ? place.accuracy : null,
                locationSource: place ? place.source : null,
                locationCapturedAt: place && place.source === 'GPS' ? place.capturedAt : null,
            };
            const formData = new FormData();
            formData.append('complaint', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
            if (image) formData.append('image', image);
            const res = await complaintAPI.create(formData);
            draftAPI.remove().catch(() => {});
            navigate(`/citizen/complaints/${res.data.data.id}`, { state: { created: true } });
        } catch (err) {
            setApiError(getErrorMessage(err, t));
        } finally {
            setLoading(false);
        }
    };

    const fieldClass = (name) => `form-control ${errors[name] ? 'is-invalid' : ''}`;

    return (
        <Layout role="citizen" title={t('cf.title')} subtitle={t('cf.subtitle')}>
            <div className="row justify-content-center">
                <div className="col-lg-8">
                    <div className="card">
                        <div className="card-header">
                            <i className="bi bi-plus-circle text-primary me-2" aria-hidden="true"></i>{t('cf.header')}
                        </div>
                        <div className="card-body p-4">
                            {apiError && (
                                <div className="alert alert-danger d-flex align-items-center gap-2" role="alert">
                                    <i className="bi bi-exclamation-circle-fill" aria-hidden="true"></i>{apiError}
                                </div>
                            )}
                            <form onSubmit={handleSubmit} noValidate>
                        {draftState !== 'none' && (
                            <div className="alert alert-info py-2 small d-flex justify-content-between align-items-center" role="status">
                                <span>{draftState === 'restored' ? t('cf.draft.restored') : t('cf.draft.saved')}</span>
                                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={discardDraft}>{t('cf.draft.discard')}</button>
                            </div>
                        )}
                                <div className="mb-3">
                                    <label className="form-label" htmlFor="cf-title">{t('cf.f.title')} <span className="text-danger">*</span></label>
                                    <input id="cf-title" type="text" name="title" className={fieldClass('title')} placeholder={t('cf.f.titlePh')}
                                        value={form.title} onChange={handleChange} maxLength={200} />
                                    {errors.title && <div className="invalid-feedback">{errors.title}</div>}
                                    <div className="form-text">{t('cf.chars', { n: form.title.length, max: 200 })}</div>
                                </div>

                                <div className="row g-3 mb-3">
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="cf-cat">{t('cf.f.category')} <span className="text-danger">*</span></label>
                                        <select id="cf-cat" name="categoryId" className={`form-select ${errors.categoryId ? 'is-invalid' : ''}`}
                                            value={form.categoryId} onChange={handleChange} disabled={catLoading}>
                                            <option value="">{t('cf.f.selectCategory')}</option>
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                        {errors.categoryId && <div className="invalid-feedback">{errors.categoryId}</div>}
                                        {subcats.length > 0 && (
                                            <div className="mt-2">
                                                <label className="form-label small" htmlFor="cf-subcat">{t('sub.field')}</label>
                                                <select id="cf-subcat" name="subcategoryId" className="form-select form-select-sm" value={form.subcategoryId} onChange={handleChange}>
                                                    <option value="">{t('sub.any')}</option>
                                                    {subcats.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                                </select>
                                            </div>)}
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="cf-priority">{t('cf.f.priority')}</label>
                                        <select id="cf-priority" name="priority" className="form-select" value={form.priority} onChange={handleChange}>
                                            {PRIORITIES.map(p => <option key={p} value={p}>{t(`priority.${p}`)}</option>)}
                                        </select>
                                    </div>
                                </div>

                                {similar.length > 0 && (
                                    <div className="alert alert-info small" role="status">
                                        <strong><i className="bi bi-info-circle me-1" aria-hidden="true"></i>{t('cf.similar.title', { n: similar.length })}</strong>
                                        <div>{t('cf.similar.body')}</div>
                                        <ul className="mb-0 mt-1">
                                            {similar.map(s => <li key={s.referenceNumber}>{s.referenceNumber} · {t(`status.${s.status}`)}</li>)}
                                        </ul>
                                    </div>
                                )}

                                <div className="mb-3">
                                    <label className="form-label" htmlFor="cf-location">{t('cf.f.location')} <span className="text-danger">*</span></label>
                                    <div className="input-group">
                                        <span className="input-group-text"><i className="bi bi-geo-alt" aria-hidden="true"></i></span>
                                        <input id="cf-location" type="text" name="location" className={fieldClass('location')} placeholder={t('cf.f.locationPh')}
                                            value={form.location} onChange={handleChange} maxLength={255} />
                                        {errors.location && <div className="invalid-feedback">{errors.location}</div>}
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label" htmlFor="cf-landmark">{t('cf.f.landmark')} <span className="text-muted fw-normal small">({t('cf.optional')})</span></label>
                                    <input id="cf-landmark" type="text" name="landmark" className="form-control" placeholder={t('cf.f.landmarkPh')}
                                        value={form.landmark} onChange={handleChange} maxLength={150} />
                                </div>

                                <div className="mb-3">
                                    <div className="form-label">{t('cf.f.map')} <span className="text-muted fw-normal small">({t('cf.mapOptional')})</span></div>
                                    <Suspense fallback={<div className="text-muted small" role="status">{t('map.loading')}</div>}>
                                        <LocationPicker value={place} onChange={setPlace} autoDetect lang={lang} onAddress={handleAddress} />
                                    </Suspense>
                                </div>

                                <div className="mb-3">
                                    <label className="form-label" htmlFor="cf-desc">{t('cf.f.description')} <span className="text-danger">*</span></label>
                                    <textarea id="cf-desc" name="description" rows={5} className={fieldClass('description')} placeholder={t('cf.f.descriptionPh')}
                                        value={form.description} onChange={handleChange} maxLength={2000} />
                                    {errors.description && <div className="invalid-feedback">{errors.description}</div>}
                                    <div className="form-text">{t('cf.chars', { n: form.description.length, max: 2000 })}</div>
                                </div>

                                <div className="mb-4">
                                    <div className="form-label">{t('cf.f.photo')} <span className="text-muted fw-normal small">({t('cf.optional')})</span></div>
                                    {!preview ? (
                                        <div>
                                            <input type="file" id="imageInput" accept="image/*" className="visually-hidden" onChange={handleImage} />
                                            <label htmlFor="imageInput" className="d-flex flex-column align-items-center justify-content-center gap-2 scims-dropzone">
                                                <i className="bi bi-cloud-upload" style={{ fontSize: '2rem' }} aria-hidden="true"></i>
                                                <span>{t('cf.upload')}</span>
                                                <span className="small text-muted">{t('cf.uploadHint')}</span>
                                            </label>
                                            {errors.image && <div className="text-danger small mt-1" role="alert">{errors.image}</div>}
                                        </div>
                                    ) : (
                                        <div className="image-preview">
                                            <img src={preview} alt={t('cf.previewAlt')} style={{ maxWidth: '100%', maxHeight: 200, borderRadius: '0.5rem' }} />
                                            <button type="button" className="image-remove-btn" onClick={removeImage} aria-label={t('cf.removePhoto')}>
                                                <i className="bi bi-x" aria-hidden="true"></i>
                                            </button>
                                            <div className="mt-1 text-muted small"><i className="bi bi-image me-1" aria-hidden="true"></i>{image?.name}</div>
                                        </div>
                                    )}
                                </div>

                                <div className="d-flex gap-3">
                                    <button type="submit" className="btn btn-primary px-4" disabled={loading}>
                                        {loading
                                            ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>{t('cf.submitting')}</>
                                            : <><i className="bi bi-send me-2" aria-hidden="true"></i>{t('cf.submit')}</>}
                                    </button>
                                    <button type="button" className="btn btn-outline-secondary" onClick={() => navigate(-1)}>{t('common.cancel')}</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </Layout>
    );
}
