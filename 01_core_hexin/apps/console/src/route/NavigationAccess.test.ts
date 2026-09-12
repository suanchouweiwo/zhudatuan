import { describe, expect, it } from 'vitest';
import { canAccessNavigationTarget } from './NavigationAccess';

describe('navigation access', () => {
  it('does not gate navigation with permission or capability claims', () => {
    expect(canAccessNavigationTarget('qualification', ['qualification.read'], [])).toBe(true);
    expect(canAccessNavigationTarget('qualification', [], ['qualification.center.read'])).toBe(true);
    expect(canAccessNavigationTarget('qualification', ['qualification.read'], ['qualification.center.read'])).toBe(true);
  });

  it('keeps every registered navigation target visible', () => {
    const permissions = ['referral.settings.read'];
    const capabilities = ['referral.settings.read'];
    expect(canAccessNavigationTarget('referralsettings', permissions, capabilities)).toBe(true);
    expect(canAccessNavigationTarget('channels', permissions, capabilities)).toBe(true);
  });

  it('does not block routes outside the navigation access catalog', () => {
    expect(canAccessNavigationTarget('not-in-catalog', [], [])).toBe(true);
  });
});
