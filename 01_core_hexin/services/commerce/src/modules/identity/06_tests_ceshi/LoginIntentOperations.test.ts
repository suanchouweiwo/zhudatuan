import { materializeExampleL1Registry } from '../../../../../../../03_quality_ceshi/fixtures/ExampleL1Registry';
import { resolveNodeContextByHost } from '@shop/config/sfl-node-kernel';
import type { QueryResult } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import type { OperationRequest } from '../../../foundation/application/OperationHandler';
import { sessionTicketOperations } from '../05_interface_jieru/http/SessionTicketOperations';

const fixtureRegistry = await materializeExampleL1Registry();

describe('active cross-node login intent', () => {
  it('uses an authenticated source node and enters the target node own accounts domain', async () => {
    const query = vi.fn().mockResolvedValue(result([{
      target_realm_id: 'realm:example:l1',
      target_accounts_host: 'accounts.example.com',
      target_target: 'storefront',
      target_application: 'example-storefront',
      target_return_origin: 'https://example.com',
    }]));

    const response = await action()(request({
      targetNodeId: 'node:example:l1',
      targetSurface: 'consumer',
      targetApplication: 'example-storefront',
      targetAccountsHost: 'accounts.zhudatuan.com',
    }), { query });

    expect(response).toMatchObject({
      status: 201,
      body: {
        sourceNode: 'node:zhudatuan:l0',
        targetNode: 'node:example:l1',
        targetRealm: 'realm:example:l1',
        targetSurface: 'consumer',
        returnOrigin: 'https://example.com',
        expiresIn: 300,
      },
    });
    const loginUrl = new URL(String((response.body as { loginUrl: string }).loginUrl));
    expect(loginUrl.origin).toBe('https://accounts.example.com');
    expect(loginUrl.searchParams.get('target')).toBe('storefront');
    expect(loginUrl.searchParams.get('application')).toBe('example-storefront');
    expect(loginUrl.searchParams.get('login_intent')).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(loginUrl.href).not.toContain('zhudatuan.com');
    expect(query).toHaveBeenCalledWith(expect.stringContaining('identity.issue_login_intent'), [
      expect.stringMatching(/^loginintent:[a-z0-9-]{36}$/),
      expect.stringMatching(/^[0-9a-f]{64}$/),
      'session:l0',
      'account:l0',
      'realm:l0',
      'node:example:l1',
      'consumer',
      'example-storefront',
    ]);
  });

  it('rejects a same-node target before any intent can be issued', async () => {
    const query = vi.fn();
    await expect(action()(request({
      targetNodeId: 'node:zhudatuan:l0',
      targetSurface: 'admin',
    }), { query })).rejects.toThrow('LOGIN_INTENT_CROSS_NODE_REQUIRED');
    expect(query).not.toHaveBeenCalled();
  });

  it('cannot be issued by a bare unauthenticated target request', async () => {
    const query = vi.fn();
    const input = request({ targetNodeId: 'node:example:l1', targetSurface: 'admin' });
    await expect(action()({ ...input, access: null }, { query })).rejects.toThrow('AUTHENTICATION_REQUIRED');
    expect(query).not.toHaveBeenCalled();
  });
});

function action() {
  const selected = sessionTicketOperations({} as never)['identity.loginintents.create'];
  if (typeof selected !== 'function') throw new Error('LOGIN_INTENT_ACTION_MISSING');
  return selected;
}

function request(body: Record<string, unknown>): OperationRequest {
  const nodeContext = resolveNodeContextByHost(fixtureRegistry, 'api.zhudatuan.com');
  const scope = { kind: 'platform' as const, id: 'organization-platform-root', path: [] };
  return {
    type: 'identity.loginintents.create',
    access: {
      actor: {
        id: 'principal:one',
        account: 'account:l0',
        realm: nodeContext.realm.ref,
        nodeContext,
        session: 'session:l0',
        membership: 'membership:l0',
        credentialVersion: 1,
        accessVersion: 1,
        target: 'console',
        assurance: { level: 1 },
      },
      membership: { id: 'membership:l0', active: true, accessVersion: 1, denies: [], grants: [] },
      scope,
      accessVersion: 1,
      capabilities: ['identity.loginintents.create'],
      assurance: { level: 1 },
      trace: 'trace:login-intent',
    },
    input: {
      path: {},
      query: {},
      headers: { host: 'api.zhudatuan.com' },
      body,
      rawBody: JSON.stringify(body),
      deadline: Date.now() + 1_000,
      signal: new AbortController().signal,
      idempotency: 'login-intent:one',
    },
  };
}

function result(rows: readonly Record<string, unknown>[]): QueryResult {
  return { rows, rowCount: rows.length } as unknown as QueryResult;
}
