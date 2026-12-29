// Mirrors backend PasswordPolicy so people get instant feedback; the server remains the authority.
export const MIN_LENGTH = 10;
export const MAX_LENGTH = 64;
export const MAX_BYTES = 72;

const COMMON = new Set([
  'password', 'password1', 'password12', 'password123', 'password1234', 'passw0rd123', 'welcome123', 'welcome1234',
  'admin12345', 'administrator1', 'qwerty12345', 'qwertyuiop1', 'letmein1234', 'iloveyou123', 'abc1234567',
  '123456789a', '1234567890', '12345678910', 'changeme123', 'scims123456', 'scims@12345', 'india123456', 'chennai1234',
  'coimbatore1', 'tamilnadu123', 'monkey12345', 'dragon12345', 'football123', 'baseball123', 'sunshine123',
]);

export function utf8Length(s) {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

/** @returns {string[]} violation codes: TOO_SHORT, TOO_LONG, NO_UPPER, NO_LOWER, NO_DIGIT, TOO_COMMON, CONTAINS_EMAIL */
export function passwordViolations(pw, email = '') {
  const v = [];
  const p = pw || '';
  if (p.length < MIN_LENGTH) v.push('TOO_SHORT');
  if (p.length > MAX_LENGTH || utf8Length(p) > MAX_BYTES) v.push('TOO_LONG');
  if (!/\p{Lu}/u.test(p)) v.push('NO_UPPER');
  if (!/\p{Ll}/u.test(p)) v.push('NO_LOWER');
  if (!/\d/.test(p)) v.push('NO_DIGIT');
  const lower = p.toLowerCase();
  if (p && (COMMON.has(lower) || new Set(lower).size < 5)) v.push('TOO_COMMON');
  const local = (email || '').split('@')[0].toLowerCase();
  if (local.length >= 4 && lower.includes(local)) v.push('CONTAINS_EMAIL');
  return v;
}
