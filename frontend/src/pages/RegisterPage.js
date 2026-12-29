import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../api';
import { getErrorMessage } from '../utils/helpers';
import { useI18n } from '../i18n/I18n';
import { passwordViolations } from '../utils/passwordPolicy';

const INITIAL = { fullName: '', email: '', password: '', confirmPassword: '', phone: '', address: '', preferredLanguage: 'en' };

export default function RegisterPage() {
  const [form, setForm]       = useState(INITIAL);
  const [errors, setErrors]   = useState({});
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw]   = useState(false);
  const navigate = useNavigate();
  const { t, lang } = useI18n();
  React.useEffect(() => { setForm(f => ({ ...f, preferredLanguage: lang === 'ta' ? 'ta' : 'en' })); }, [lang]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    setErrors(er => ({ ...er, [name]: '' }));
    setApiError('');
  };

  const validate = () => {
    const errs = {};
    if (!form.fullName.trim()) errs.fullName = t('v.nameReq');
    else if (form.fullName.length < 2) errs.fullName = t('v.min2');
    if (!form.email.trim()) errs.email = t('v.emailReq');
    else if (!/\S+@\S+\.\S+/.test(form.email)) errs.email = t('v.emailBad');
    if (!form.password) errs.password = t('v.pwReq');
    else {
      const bad = passwordViolations(form.password, form.email);
      if (bad.includes('TOO_SHORT')) errs.password = t('v.pwShort');
      else if (bad.includes('TOO_LONG')) errs.password = t('v.pwLong');
      else if (bad.some(c => ['NO_UPPER', 'NO_LOWER', 'NO_DIGIT'].includes(c))) errs.password = t('v.pwComplex');
      else if (bad.includes('CONTAINS_EMAIL')) errs.password = t('v.pwEmail');
      else if (bad.includes('TOO_COMMON')) errs.password = t('v.pwCommon');
    }
    if (form.password !== form.confirmPassword) errs.confirmPassword = t('v.pwMismatch');
    if (form.phone && !/^[0-9]{10}$/.test(form.phone)) errs.phone = t('v.phoneBad');
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    setLoading(true);
    try {
      const { confirmPassword, ...payload } = form;
      await authAPI.register(payload);
      navigate('/citizen/login', { state: { registered: true } });
    } catch (err) {
      setApiError(getErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper" style={{ alignItems: 'flex-start', paddingTop: '2rem' }}>
      <div className="auth-card" style={{ maxWidth: 520 }}>
        <div className="auth-logo">
          <div className="logo-icon"><i className="bi bi-person-plus"></i></div>
          <h4>{t('auth.createTitle')}</h4>
          <p>{t('auth.createSub')}</p>
        </div>

        {apiError && (
          <div className="alert alert-danger d-flex align-items-center gap-2 mb-3">
            <i className="bi bi-exclamation-circle-fill"></i>
            <span>{apiError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="row g-3">
            <div className="col-12">
              <label className="form-label">{t('auth.fullName')} <span className="text-danger">*</span></label>
              <div className="input-group">
                <span className="input-group-text"><i className="bi bi-person"></i></span>
                <input type="text" name="fullName"
                  className={`form-control ${errors.fullName ? 'is-invalid' : ''}`}
                  placeholder={t('auth.ph.name')} value={form.fullName} onChange={handleChange} />
                {errors.fullName && <div className="invalid-feedback">{errors.fullName}</div>}
              </div>
            </div>

            <div className="col-12">
              <label className="form-label">{t('auth.email')} <span className="text-danger">*</span></label>
              <div className="input-group">
                <span className="input-group-text"><i className="bi bi-envelope"></i></span>
                <input type="email" name="email"
                  className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                  placeholder={t('auth.ph.email')} value={form.email} onChange={handleChange} />
                {errors.email && <div className="invalid-feedback">{errors.email}</div>}
              </div>
            </div>

            <div className="col-12">
              <label className="form-label">{t('auth.password')} <span className="text-danger">*</span></label>
              <div className="input-group">
                <span className="input-group-text"><i className="bi bi-lock"></i></span>
                <input type={showPw ? 'text' : 'password'} name="password"
                  className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                  placeholder={t('v.pwPlaceholder')} value={form.password} onChange={handleChange} />
                <button type="button" className="input-group-text bg-transparent" aria-label={t(showPw ? 'a11y.hidePw' : 'a11y.showPw')} aria-pressed={showPw}
                  onClick={() => setShowPw(p => !p)}>
                  <i className={`bi ${showPw ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                </button>
                {errors.password && <div className="invalid-feedback">{errors.password}</div>}
              </div>
            </div>

            <div className="col-12">
              <label className="form-label">{t('auth.confirm')} <span className="text-danger">*</span></label>
              <div className="input-group">
                <span className="input-group-text"><i className="bi bi-lock-fill"></i></span>
                <input type="password" name="confirmPassword"
                  className={`form-control ${errors.confirmPassword ? 'is-invalid' : ''}`}
                  placeholder={t('auth.ph.repeat')} value={form.confirmPassword} onChange={handleChange} />
                {errors.confirmPassword && <div className="invalid-feedback">{errors.confirmPassword}</div>}
              </div>
            </div>

            <div className="col-md-6">
              <label className="form-label">{t('auth.phone')}</label>
              <div className="input-group">
                <span className="input-group-text"><i className="bi bi-telephone"></i></span>
                <input type="tel" name="phone"
                  className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                  placeholder={t('auth.ph.phone')} value={form.phone} onChange={handleChange} />
                {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
              </div>
            </div>

            <div className="col-12">
              <label className="form-label">{t('auth.address')}</label>
              <textarea name="address" rows={2}
                className="form-control" placeholder={t('auth.ph.address')}
                value={form.address} onChange={handleChange} />
            </div>
          </div>

          <div className="mt-3">
            <label className="form-label" htmlFor="reg-lang">{t('account.language')}</label>
            <select id="reg-lang" name="preferredLanguage" className="form-select" value={form.preferredLanguage} onChange={handleChange}>
              <option value="en">{t('lang.en')}</option>
              <option value="ta">தமிழ்</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary w-100 py-2 mt-4" disabled={loading}>
            {loading
              ? <><span className="spinner-border spinner-border-sm me-2"></span>{t('auth.registering')}</>
              : <><i className="bi bi-person-check me-2"></i>{t('auth.register')}</>}
          </button>
        </form>

        <hr className="my-3" />
        <p className="text-center mb-0" style={{ fontSize: '0.875rem' }}>
          {t('auth.have')}{' '}
          <Link to="/citizen/login" className="fw-semibold text-decoration-none">{t('auth.signin')}</Link>
        </p>
        <p className="text-center mt-2 mb-0">
          <Link to="/" className="text-muted text-decoration-none" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-arrow-left me-1"></i>{t('auth.back')}
          </Link>
        </p>
      </div>
    </div>
  );
}
