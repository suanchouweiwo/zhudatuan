import { describe, expect, it } from 'vitest';
import { RUNTIME_LIMITS } from '@shop/config/runtime';
import { poolConfiguration } from './Pool';

describe('database pool profiles', () => {
  it('keeps query, command and worker capacity isolated from the generated capacity source', () => {
    const query = poolConfiguration('query');
    const command = poolConfiguration('command');
    const worker = poolConfiguration('worker');
    expect(query.max).toBe(RUNTIME_LIMITS.pool.query.maximumConnections);
    expect(command.max).toBe(RUNTIME_LIMITS.pool.command.maximumConnections);
    expect(worker.max).toBe(RUNTIME_LIMITS.pool.worker.maximumConnections);
    expect(query.min).toBe(1);
    expect(command.min).toBe(0);
    expect(query.keepAlive).toBe(true);
    expect(query.keepAliveInitialDelayMillis).toBe(1_000);
    expect(new Set([query.application_name, command.application_name, worker.application_name]).size).toBe(3);
    expect(query.options).toContain(`statement_timeout=${RUNTIME_LIMITS.pool.query.statementTimeoutMilliseconds}`);
  });

  it('pins a server-owned Data Scope, Mall and Realm into a worker connection', () => {
    const worker = poolConfiguration('worker', {
      dataScopeId: 'organization-platform-root',
      mallId: 'mall-zhudatuan',
      realmId: 'realm:l0',
    });
    expect(worker.options).toContain('-c app.scope_id=organization-platform-root');
    expect(worker.options).toContain('-c app.mall_id=mall-zhudatuan');
    expect(worker.options).toContain('-c app.realm_id=realm:l0');
    expect(worker.options).toContain('-c app.workload=jobs');
    expect(() => poolConfiguration('worker', {
      dataScopeId: 'mall:valid', mallId: 'mall:valid', realmId: 'realm:invalid value',
    })).toThrow('DATABASE_SESSION_SCOPE_INVALID');
  });
});
