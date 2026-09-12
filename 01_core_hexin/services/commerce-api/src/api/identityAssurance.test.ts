import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadMemberAssurance } from './identityAssurance';
import type { WorkerEnv } from './types';

const env = {
  SUPABASE_URL: 'https://db.example',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role',
} satisfies WorkerEnv;

afterEach(() => vi.unstubAllGlobals());

describe('member identity assurance', () => {
  it('exposes the persisted assurance as account information', async () => {
    const assurance = {
      level: 'phone' as const,
      accountAuthenticated: true,
      accountAuthenticatedAt: '2026-08-13T00:00:00Z',
      phoneVerified: true,
      phoneVerifiedAt: '2026-08-13T00:05:00Z',
      phoneVerificationMethod: 'sms_otp',
      paymentEligible: true,
      restrictedCapabilities: [],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(assurance), { status: 200, headers: { 'content-type': 'application/json' } }))
    );
    await expect(loadMemberAssurance(env, 'member-one')).resolves.toEqual(assurance);
  });
});
