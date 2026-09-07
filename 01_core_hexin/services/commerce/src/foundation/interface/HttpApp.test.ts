import { CONTRACT_VERSION } from '@shop/contract';
import { createTelemetry } from '@shop/telemetry';
import { describe, expect, it } from 'vitest';
import type { RouteRegistry } from '../../bootstrap/RouteRegistry';
import { OperationMetrics } from '../telemetry/OperationMetrics';
import { HttpApp } from './HttpApp';

function routes(): RouteRegistry {
  return {
    match: () => ({
      operation: 'identity.sessions.create',
      parameters: {},
      handler: async () => ({ status: 200, body: { accepted: true } }),
    }),
  } as unknown as RouteRegistry;
}

describe('HttpApp contract handshake', () => {
  it('returns upgrade required before invoking a route with a missing contract version', async () => {
    const response = await new HttpApp(routes(), []).handle(new Request('https://api.example/api/v1/identity/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }));
    expect(response.status).toBe(426);
    expect(response.headers.get('x-contract-version')).toBe(CONTRACT_VERSION);
    expect(response.headers.get('location')).toBeNull();
    expect(await response.json()).toMatchObject({
      code: 'CONTRACT_VERSION_UNSUPPORTED',
      message: '客户端版本不兼容，请刷新页面后重试',
      required: CONTRACT_VERSION,
    });
  });

  it('clears stale identity cookies without redirecting or retrying server-side', async () => {
    const response = await new HttpApp(routes(), ['https://accounts.zhudatuan.com']).handle(new Request('https://api.zhudatuan.com/api/v1/identity/sessions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'shop_session=old-session; shop_csrf=old-csrf',
        origin: 'https://accounts.zhudatuan.com',
        'x-contract-version': CONTRACT_VERSION,
      },
      body: '{}',
    }));

    expect(response.status).toBe(403);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('set-cookie')).toContain('shop_session=;');
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(response.headers.get('set-cookie')).toContain('shop_csrf=;');
    expect(await response.json()).toMatchObject({ code: 'CSRF_TOKEN_INVALID' });
  });

  it('records the identity node, realm, operation, version and failing phase without request secrets', async () => {
    const records: Readonly<Record<string, unknown>>[] = [];
    const metrics = new OperationMetrics(createTelemetry((record) => { records.push(record); }));
    const response = await new HttpApp(routes(), ['https://accounts.hbbtzn.com'], undefined, undefined, metrics)
      .handle(new Request('https://api.hbbtzn.com/api/v1/identity/sessions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: 'shop_session=private-session; shop_csrf=private-csrf',
          origin: 'https://accounts.hbbtzn.com',
          authorization: 'Bearer private-bearer-token',
          'x-contract-version': CONTRACT_VERSION,
        },
        body: JSON.stringify({ mobile: '13800138000', password: 'Private-Password-1!', otp: '483921', ticket: 'private-ticket' }),
      }));

    expect(response.status).toBe(403);
    const log = records.find((record) => record.event === 'commerce.operation.completed');
    expect(log).toMatchObject({
      level: 'warn', event: 'commerce.operation.completed', nodeId: 'l1', realmId: 'realm:l1',
      operation: 'identity.sessions.create', version: CONTRACT_VERSION, phase: 'csrf',
      result: 'failure', errorCode: 'CSRF_TOKEN_INVALID', data: { status: 403 },
    });
    const serialized = JSON.stringify(log);
    for (const secret of ['private-session', 'private-csrf', 'private-bearer-token', '13800138000',
      'Private-Password-1!', '483921', 'private-ticket']) expect(serialized).not.toContain(secret);
  });

  it('records a contract mismatch as HTTP 426 in the contract phase', async () => {
    const records: Readonly<Record<string, unknown>>[] = [];
    const metrics = new OperationMetrics(createTelemetry((record) => { records.push(record); }));
    const response = await new HttpApp(routes(), [], undefined, undefined, metrics)
      .handle(new Request('https://api.zhudatuan.com/api/v1/identity/sessions', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-contract-version': '0.0.0' }, body: '{}',
      }));

    expect(response.status).toBe(426);
    expect(records.find((record) => record.event === 'commerce.operation.completed')).toMatchObject({
      nodeId: 'l0', realmId: 'realm:l0', operation: 'identity.sessions.create', phase: 'contract',
      result: 'failure', errorCode: 'CONTRACT_VERSION_UNSUPPORTED', data: { status: 426 },
    });
  });

  it('allows the exact generated contract version', async () => {
    const response = await new HttpApp(routes(), ['https://shop.example']).handle(new Request('https://api.example/api/v1/identity/sessions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'origin': 'https://shop.example', 'x-contract-version': CONTRACT_VERSION },
      body: '{}',
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('https://shop.example');
    expect(response.headers.get('access-control-allow-credentials')).toBe('true');
  });

  it('allows the canonical session version header during browser preflight', async () => {
    const response = await new HttpApp(routes(), ['https://shop.example']).handle(new Request('https://api.example/api/v1/members/me', {
      method: 'OPTIONS',
      headers: { origin: 'https://shop.example', 'access-control-request-method': 'GET', 'access-control-request-headers': 'x-access-version' },
    }));
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-headers')).toContain('x-access-version');
    expect(response.headers.get('access-control-allow-headers')).toContain('x-device-id');
  });

  it('ends a request when its total deadline is exhausted', async () => {
    const slow = { match: () => ({ operation: 'identity.sessions.create', parameters: {}, handler: async () => new Promise(() => undefined) }) } as unknown as RouteRegistry;
    const response = await new HttpApp(slow, [], undefined, 5).handle(new Request('https://api.example/api/v1/identity/sessions', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-contract-version': CONTRACT_VERSION }, body: '{}',
    }));
    expect(response.status).toBe(504);
    expect(await response.json()).toMatchObject({ code: 'DEADLINE_EXCEEDED' });
  });
});
