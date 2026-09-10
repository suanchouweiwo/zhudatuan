import { describe, expect, it } from 'vitest';
import {
  PASSWORD_MIN_LENGTH,
  passwordMeetsPolicy,
} from './PasswordPolicyContract';

describe('password policy contract', () => {
  it('accepts any non-whitespace value of at least 6 characters except the exact value 123456', () => {
    expect(passwordMeetsPolicy('12345')).toBe(false);
    expect(passwordMeetsPolicy('123456')).toBe(false);
    expect(passwordMeetsPolicy('654321')).toBe(true);
    expect(passwordMeetsPolicy('abcdef')).toBe(true);
    expect(passwordMeetsPolicy('      ')).toBe(false);
    expect(passwordMeetsPolicy('abc 123')).toBe(false);
    expect(passwordMeetsPolicy('abc\t123')).toBe(false);
    expect(passwordMeetsPolicy('1234567')).toBe(true);
    expect(passwordMeetsPolicy('a'.repeat(PASSWORD_MIN_LENGTH))).toBe(true);
    expect(passwordMeetsPolicy('a'.repeat(1024))).toBe(true);
  });
});
