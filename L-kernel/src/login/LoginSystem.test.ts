import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { AuthTransaction } from './AuthTransaction';
import { LoginSystem, type LoginInput, type LoginProviders, type LoginStore } from './LoginSystem';

function fixture(instance: string) {
  const account = { account_id: `account:${instance}`, realm_id: `realm:${instance}`, principal_id: `principal:${instance}`, credential_version: 1 };
  const memberships = [1, 2].map((number) => ({ id: `membership:${instance}:${number}`, client: 'storefront', organization_id: `mall:${instance}`, access_version: 1 }));
  const calls: string[] = [];
  const store: LoginStore<{ node_id: string }> = {
    passwordCredential: async () => ({ ...account, secret_hash: 'existing-encoded-password' }),
    verifySmsChallenge: async () => account,
    recordInvalidSmsChallenge: async () => {},
    membershipAccount: async () => account,
    memberships: async () => memberships,
    storefront: async () => ({ application_slug: `app:${instance}`, organization_id: `mall:${instance}` }),
    activeMembershipContext: async () => { calls.push('context'); return { node_id: `node:${instance}` }; },
    consumeSmsChallenge: vi.fn(async () => { calls.push('consume-sms'); return true; }),
    createSession: vi.fn(async () => { calls.push('session'); }),
    createSmsAssurance: async () => { calls.push('assurance'); },
    consumeLoginIntent: async () => undefined,
    publishSessionCreated: vi.fn(async () => { calls.push('event'); }),
  };
  const providers: LoginProviders<string> = {
    passwords: { verify: async () => true },
    digest: (value) => createHash('sha256').update(value).digest('hex'),
    codeDigest: (challenge, code) => `${challenge}:${code}`,
    issueTicket: vi.fn(async () => { calls.push('ticket'); return { ticket: `ticket:${instance}`, state: 'state' }; }),
    consumeTicket: async () => ({ returnTarget: `https://${instance}.example/`, sessionExpiresAt: new Date('2026-10-05T00:00:00Z') }),
  };
  const input: LoginInput = {
    realm: { realmId: account.realm_id, target: 'storefront', surface: 'consumer', membershipClient: 'storefront', membershipOrganizationId: `mall:${instance}`, application: `app:${instance}` },
    credential: { provider: 'phone_otp', challenge: () => ({ id: 'challenge:fixture', code: '123456' }) },
    subjectHash: 'subject:fixture',
    authorization: AuthTransaction.start({ state: 'a'.repeat(32), nonce: 'b'.repeat(32), challenge: 'c'.repeat(43) }),
    peerAddress: '127.0.0.1', userAgent: 'member-functional-test', deviceLabel: 'fixture',
  };
  return { account, memberships, calls, store, providers, input, system: new LoginSystem(store, providers) };
}

describe('shared login membership workflow', () => {
  it('returns membership choices without consuming the SMS or creating a session', async () => {
    const f = fixture('first');
    const result = await f.system.createSession(f.input);
    expect(result).toEqual({ kind: 'membership_selection', principal: f.account.principal_id, memberships: f.memberships });
    expect(f.calls).toEqual([]);
    expect(f.store.consumeSmsChallenge).not.toHaveBeenCalled();
    expect(f.store.createSession).not.toHaveBeenCalled();
    expect(f.providers.issueTicket).not.toHaveBeenCalled();
  });

  it('consumes the selected SMS once and publishes the session before issuing its ticket', async () => {
    const f = fixture('first');
    const result = await f.system.createSession({ ...f.input, requestedMembership: f.memberships[1]!.id });
    expect(result).toMatchObject({ kind: 'session_created', membership: f.memberships[1], activeContext: { node_id: 'node:first' } });
    expect(f.store.consumeSmsChallenge).toHaveBeenCalledTimes(1);
    expect(f.calls).toEqual(['context', 'consume-sms', 'session', 'assurance', 'event', 'ticket']);
  });

  it('uses independent accounts and node bindings for two instances of the same core', async () => {
    const first = fixture('first');
    const second = fixture('second');
    for (const f of [first, second]) {
      await f.system.createSession({ ...f.input, credential: { provider: 'password', password: () => 'fixture-password' }, requestedMembership: f.memberships[0]!.id });
      expect(f.store.createSession).toHaveBeenCalledWith(expect.objectContaining({ account: expect.objectContaining(f.account), membership: f.memberships[0] }));
      expect(f.providers.issueTicket).toHaveBeenCalledWith(expect.any(String), f.account.realm_id, f.account.account_id, 'storefront', f.input.authorization);
      expect(f.store.publishSessionCreated).toHaveBeenCalledWith(expect.any(String), f.memberships[0]!.id, expect.objectContaining({ realm: expect.objectContaining({ nodeId: f.account.realm_id.replace('realm:', 'node:') }) }));
    }
  });
});
