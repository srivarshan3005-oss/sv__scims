import { passwordViolations } from './passwordPolicy';

/** First problem with a password as a translated message, or '' when it is acceptable. Same rules as the server. */
export function passwordError(password, email, t) {
  if (!password) return t('v.pwReq');
  const bad = passwordViolations(password, email || '');
  if (bad.includes('TOO_SHORT')) return t('v.pwShort');
  if (bad.includes('TOO_LONG')) return t('v.pwLong');
  if (bad.some((c) => ['NO_UPPER', 'NO_LOWER', 'NO_DIGIT'].includes(c))) return t('v.pwComplex');
  if (bad.includes('CONTAINS_EMAIL')) return t('v.pwEmail');
  if (bad.includes('TOO_COMMON')) return t('v.pwCommon');
  return '';
}
