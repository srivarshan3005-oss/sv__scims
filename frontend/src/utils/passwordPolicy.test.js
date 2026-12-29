import { passwordViolations, utf8Length } from './passwordPolicy';

test('accepts a strong password', () => {
  expect(passwordViolations('Sunrise-Ridge-42', 'asha@example.com')).toEqual([]);
});
test('flags each weakness', () => {
  expect(passwordViolations('Ab1')).toContain('TOO_SHORT');
  expect(passwordViolations('alllowercase12')).toContain('NO_UPPER');
  expect(passwordViolations('ALLUPPERCASE12')).toContain('NO_LOWER');
  expect(passwordViolations('NoDigitsHereAtAll')).toContain('NO_DIGIT');
  expect(passwordViolations('Password123')).toContain('TOO_COMMON');
  expect(passwordViolations('Aaaaaaaaa1')).toContain('TOO_COMMON');
  expect(passwordViolations('Meenakshi-2026-x', 'meenakshi@example.com')).toContain('CONTAINS_EMAIL');
});
test('byte length limit matches bcrypt', () => {
  expect(utf8Length('abc')).toBe(3);
  expect(utf8Length('த')).toBe(3);
  expect(passwordViolations('Aa1' + 'த'.repeat(30))).toContain('TOO_LONG');
});
