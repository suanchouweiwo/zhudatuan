// @vitest-environment node
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ConsoleContext } from '../../entity/session/ConsoleSession';
import { acceptTransfer, cancelTransfer, createTransfer } from './OwnerTransferQuery';

const context: ConsoleContext = {
  session: {
    actor: 'principal:owner', membership: 'membership:owner', accessVersion: 11,
    target: 'console', scope: { kind: 'platform', id: 'tenant-zhudatuan' },
    scopes: [{ kind: 'platform', id: 'tenant-zhudatuan' }], assurance: { level: 1 },
    csrf: 'csrf-token-from-session', syncedAt: '2026-08-29T00:00:00.000Z',
  },
  profile: { display_name: '当前 Owner', employee_no: null },
  scope: { kind: 'platform', id: 'tenant-zhudatuan' },
  scopes: [{ kind: 'platform', id: 'tenant-zhudatuan' }],
};

const baseTransfer = {
  id: 'owner-transfer:1',
  sourceMembership: 'membership:owner',
  targetMembership: 'membership:successor',
  targetMember: 'member:successor',
  targetPrincipal: 'principal:successor',
  targetDisplayName: '接任管理员',
  formerOwnerMode: 'retain_admin' as const,
  formerOwnerRole: 'role-platform-admin-v2',
  version: 1,
};

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('Owner transfer direct commands', () => {
  it('creates without Step-Up, preview or action proof', async () => {
    server.use(http.post('*/api/v1/access/ownership/transfers', async ({ request }) => {
      expect(request.headers.get('if-match')).toBe('"4"');
      expect(request.headers.get('x-access-version')).toBe('11');
      expect(request.headers.get('x-action-proof')).toBeNull();
      expect(request.headers.get('x-csrf-token')).toBe('csrf-token-from-session');
      expect(await request.json()).toEqual({
        targetMembership: 'membership:successor',
        formerOwnerMode: 'retain_admin',
        formerOwnerRole: 'role-platform-admin-v2',
      });
      return HttpResponse.json({ ...baseTransfer, state: 'pending_acceptance' }, { status: 201 });
    }));

    const result = await createTransfer(context, {
      targetMembership: 'membership:successor',
      formerOwnerMode: 'retain_admin',
      formerOwnerRole: 'role-platform-admin-v2',
    }, 4);
    expect(result.state).toBe('pending_acceptance');
  });

  it('accepts directly with the current session and transfer version', async () => {
    server.use(http.post('*/api/v1/access/ownership/transfers/:transferid/accept', async ({ request, params }) => {
      expect(params.transferid).toBe('owner-transfer:1');
      expect(request.headers.get('if-match')).toBe('"1"');
      expect(request.headers.get('x-action-proof')).toBeNull();
      return HttpResponse.json({
        state: 'active',
        version: 5,
        owner: {
          membership: 'membership:successor',
          member: 'member:successor',
          principal: 'principal:successor',
          displayName: '接任管理员',
        },
        transfer: { ...baseTransfer, state: 'accepted', version: 2 },
      });
    }));

    const result = await acceptTransfer(context, 'owner-transfer:1', 1);
    expect(result.transfer.state).toBe('accepted');
  });

  it('cancels directly and supplies a default reason', async () => {
    server.use(http.post('*/api/v1/access/ownership/transfers/:transferid/cancel', async ({ request }) => {
      expect(request.headers.get('if-match')).toBe('"1"');
      expect(request.headers.get('x-action-proof')).toBeNull();
      expect(await request.json()).toEqual({ reason: '用户取消' });
      return HttpResponse.json({ ...baseTransfer, state: 'cancelled', version: 2 });
    }));

    const result = await cancelTransfer(context, 'owner-transfer:1', 1, '');
    expect(result.state).toBe('cancelled');
  });
});
