import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { ConsoleContext } from '../../entity/session/ConsoleSession';
import { OwnerTransferPanel } from './OwnerTransferPanel';

const transfer = {
  id: 'owner-transfer:1',
  sourceMembership: 'membership:owner',
  targetMembership: 'membership:successor',
  targetMember: 'member:successor',
  targetPrincipal: 'principal:successor',
  targetDisplayName: '接任管理员',
  formerOwnerMode: 'remove_admin' as const,
  formerOwnerRole: null,
  version: 1,
};

const targetContext: ConsoleContext = {
  session: {
    actor: 'principal:successor', membership: 'membership:successor', accessVersion: 7,
    target: 'console', scope: { kind: 'tenant', id: 'tenant-zhudatuan' },
    scopes: [{ kind: 'tenant', id: 'tenant-zhudatuan' }, { kind: 'self', id: 'principal:successor' }],
    assurance: { level: 1 }, csrf: 'csrf-target', syncedAt: '2026-08-29T00:00:00.000Z',
  },
  profile: { display_name: '接任管理员', employee_no: null },
  scope: { kind: 'tenant', id: 'tenant-zhudatuan' },
  scopes: [{ kind: 'tenant', id: 'tenant-zhudatuan' }, { kind: 'self', id: 'principal:successor' }],
};

const ownerContext: ConsoleContext = {
  ...targetContext,
  session: {
    ...targetContext.session,
    actor: 'principal:owner',
    membership: 'membership:owner',
    csrf: 'csrf-owner',
    scopes: [{ kind: 'tenant', id: 'tenant-zhudatuan' }, { kind: 'self', id: 'principal:owner' }],
  },
  profile: { display_name: '当前 Owner', employee_no: null },
  scopes: [{ kind: 'tenant', id: 'tenant-zhudatuan' }, { kind: 'self', id: 'principal:owner' }],
};

const owner = {
  membership: 'membership:owner', member: 'member:owner', principal: 'principal:owner', displayName: '当前 Owner',
};

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => { cleanup(); server.resetHandlers(); });
afterAll(() => server.close());

describe('Owner transfer panel', () => {
  it('lets the successor accept immediately without cooling, Step-Up or proof', async () => {
    server.use(
      http.get('*/api/v1/access/ownership', () => HttpResponse.json({
        state: 'active', version: 4, owner, candidates: [], formerOwnerRoles: [], pending: { ...transfer, state: 'pending_acceptance' },
      })),
      http.post('*/api/v1/access/ownership/transfers/:transferid/accept', ({ request }) => {
        expect(request.headers.get('x-action-proof')).toBeNull();
        expect(request.headers.get('if-match')).toBe('"1"');
        return HttpResponse.json({
          state: 'active', version: 5,
          owner: {
            membership: 'membership:successor', member: 'member:successor',
            principal: 'principal:successor', displayName: '接任管理员',
          },
          transfer: { ...transfer, state: 'accepted', version: 2 },
        });
      }),
    );

    const user = userEvent.setup();
    renderPanel(targetContext);
    const accept = await screen.findByRole('button', { name: '确认接任 Owner' });
    expect(screen.queryByText(/冷静期|Step-Up|Proof/)).toBeNull();
    await user.click(accept);
    const confirmations = await screen.findAllByRole('button', { name: '确认接任 Owner' });
    await user.click(confirmations.at(-1)!);
    expect(await screen.findByText('唯一 Owner 席位已完成交换')).toBeTruthy();
  });

  it('lets the current owner create a transfer directly', async () => {
    server.use(
      http.get('*/api/v1/access/ownership', () => HttpResponse.json({
        state: 'active', version: 4, owner,
        candidates: [{
          membership: 'membership:successor', member: 'member:successor', principal: 'principal:successor',
          displayName: '接任管理员', roles: ['普通管理员'], accessVersion: 7,
        }],
        formerOwnerRoles: [], pending: null,
      })),
      http.post('*/api/v1/access/ownership/transfers', async ({ request }) => {
        expect(request.headers.get('x-action-proof')).toBeNull();
        expect(await request.json()).toEqual({
          targetMembership: 'membership:successor', formerOwnerMode: 'remove_admin',
        });
        return HttpResponse.json({ ...transfer, state: 'pending_acceptance' }, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderPanel(ownerContext);
    await user.click(await screen.findByRole('button', { name: '发起 Owner 转让' }));
    const confirmations = await screen.findAllByRole('button', { name: '发起 Owner 转让' });
    await user.click(confirmations.at(-1)!);
    expect(await screen.findByText('Owner 转让已发起，接任人现在可以直接确认。')).toBeTruthy();
  });
});

function renderPanel(context: ConsoleContext) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  return render(<QueryClientProvider client={client}><OwnerTransferPanel context={context} /></QueryClientProvider>);
}
