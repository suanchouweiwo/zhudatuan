import type { PoolClient, QueryResult } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { Container } from '../../../bootstrap/Container';
import type { ModuleContext } from '../../../bootstrap/ModuleRegistry';
import { AUDIT_SINK, type AuditSink } from '../../../foundation/application/AuditSink';
import { ModuleOperations, operationRequestHash, writeTransactionOperation, type OperationDatabase } from '../../../foundation/application/ModuleOperations';
import type { OperationRequest } from '../../../foundation/application/OperationHandler';
import type { Transaction } from '../../../foundation/application/UnitOfWork';
import { PgTransactionAccess, pgTransactionAccess } from '../../../foundation/infrastructure/PgTransactionAccess';
import { PgUnitOfWork } from '../../../foundation/infrastructure/PgUnitOfWork';
import { SECURITY_KEYS } from '../../../foundation/infrastructure/SecretStore';
import { DATABASE_POOL, type DatabasePool } from '../../../foundation/persistence/Pool';
import { createTransactionContext, type TransactionContextValues, type WriteTx } from '../../../foundation/persistence/TransactionContext';
import { OrderPort } from '../01_public_gongkai/ports_jiekou/OrderPort';
import { orderOperations } from '../03_application_yingyong/services_fuwu/OrderOperations';

describe('order write path regression', () => {
  it('keeps unpaid-order cancellation on its existing guarded update', async () => {
    const query = vi.fn(async (_text: string, _values?: readonly unknown[]) => result([{ id: 'order:one' }]));

    await new OrderPort().cancelUnpaid({ query } as unknown as OperationDatabase, 'order:one');

    expect(String(query.mock.calls[0]?.[0])).toContain("payment_state in('unpaid','authorizing')");
    expect(query.mock.calls[0]?.[1]).toEqual(['order:one']);
  });

  it('keeps aftersale application inside the existing idempotent write transaction', async () => {
    let requestHash = '';
    const sql: string[] = [];
    const client = {
      query: async (text: string, values: readonly unknown[] = []) => {
        sql.push(text);
        if (text.includes('insert into runtime.idempotency')) requestHash = String(values[3]);
        if (text.includes('pg_advisory_unlock')) return result([{ released: true }]);
        if (text.startsWith('select request_hash,state,response')) return result([{ request_hash: requestHash, state: 'started', response: null }]);
        if (text.includes('select id,lifecycle_state,payment_state')) return result([{
          id: 'order:one', lifecycle_state: 'active', payment_state: 'paid', fulfillment_state: 'shipped', aftersale_state: 'none',
        }]);
        if (text.includes('insert into ordering.aftersale')) return result([{ id: 'aftersale:one', state: 'requested' }]);
        return result([]);
      },
      release: () => undefined,
    } as unknown as PoolClient;
    const pool = { connect: async () => client, workload: () => pool } as unknown as DatabasePool;
    const audit: AuditSink = { record: async () => undefined, access: async () => undefined };
    const container = new Container();
    container.bind(DATABASE_POOL, pool);
    container.bind(AUDIT_SINK, audit);
    container.bind(SECURITY_KEYS, { identity: 'identity-key', quote: 'quote-signing-key-at-least-32-bytes', session: 'session-key' });

    await expect(orderOperations({ container } as unknown as ModuleContext).invoke(aftersaleRequest()))
      .resolves.toMatchObject({ status: 201, body: { id: 'aftersale:one', state: 'requested' } });

    expect(index(sql, 'pg_advisory_lock')).toBeLessThan(index(sql, 'begin isolation level serializable'));
    expect(index(sql, 'begin isolation level serializable')).toBeLessThan(index(sql, "update ordering.orderrecord set aftersale_state='requested'"));
    expect(sql.some((text) => text.includes("update ordering.orderrecord set aftersale_state='requested'"))).toBe(true);
    expect(index(sql, 'commit')).toBeLessThan(index(sql, 'pg_advisory_unlock'));
  });
});

describe('ModuleOperations branded write transaction', () => {
  it('locks idempotency before passing an active WriteTx and invalidates it before returning', async () => {
    const sql: string[] = [];
    let requestHash = '';
    const delivered: WriteTx[] = [];
    let executions = 0;
    const client = {
      query: async (text: string, values: readonly unknown[] = []) => {
        sql.push(text);
        if (text.includes('insert into runtime.idempotency')) requestHash = String(values[3]);
        if (text.includes('pg_advisory_unlock')) return result([{ released: true }]);
        if (text.startsWith('select request_hash,state,response')) {
          return result([{ request_hash: requestHash, state: 'started', response: null }]);
        }
        return result([]);
      },
      release: () => undefined,
    } as unknown as PoolClient;
    const pool = { connect: async () => client, workload: () => pool } as unknown as DatabasePool;
    const audit: AuditSink = { record: async () => undefined, access: async () => undefined };
    const operations = new ModuleOperations('order', pool, audit, {
      'order.orders.create': writeTransactionOperation(async (request, context) => {
        delivered.push(context);
        executions += 1;
        expect(context).toMatchObject({
          mode: 'write', operation: request.type, trace: request.access!.trace, scope: request.access!.scope.id,
          membershipId: request.access!.membership.id, actorId: request.access!.actor.id,
          sovereigntyTier: 'sovereign', hostSovereignNodeId: 'self',
        });
        if (executions < 4) throw Object.assign(new Error('retry'), { code: executions % 2 === 1 ? '40001' : '40P01' });
        await pgTransactionAccess.database(context).query('select 1 as branded_order_create');
        return { status: 201, body: { id: 'order:one' } };
      }),
    }, ['order.orders.create']);
    const request = orderCreateRequest();

    await expect(operations.invoke(request)).resolves.toEqual({ status: 201, body: { id: 'order:one' } });

    expect(requestHash).toBe(operationRequestHash(request));
    expect(delivered).toHaveLength(4);
    expect(delivered.every((context) => context === delivered[0])).toBe(true);
    expect(index(sql, 'pg_advisory_lock')).toBeLessThan(index(sql, 'begin isolation level serializable'));
    expect(index(sql, 'insert into runtime.idempotency')).toBeLessThan(index(sql, 'select request_hash,state,response'));
    expect(index(sql, 'select request_hash,state,response')).toBeLessThan(index(sql, 'select 1 as branded_order_create'));
    expect(lastIndex(sql, 'commit')).toBeLessThan(lastIndex(sql, 'pg_advisory_unlock'));
    expect(() => pgTransactionAccess.database(delivered[0]!)).toThrow('TRANSACTION_CONTEXT_INACTIVE');
  });
});

describe('PgTransactionAccess', () => {
  it('binds the exact context object and invalidates it when the transaction callback ends', async () => {
    const access = new PgTransactionAccess();
    const context = createTransactionContext(transactionValues('write'));
    const other = createTransactionContext(transactionValues('write'));
    const query = vi.fn(async () => result([]));
    const transaction = { query } as Transaction;
    let database: ReturnType<PgTransactionAccess['database']> | undefined;

    await access.withActiveContext(context, transaction, async (active) => {
      expect(active).toBe(context);
      expect(() => access.database(other)).toThrow('TRANSACTION_CONTEXT_INACTIVE');
      database = access.database(active);
      expect(Object.keys(database)).toEqual(['query']);
      await database.query('select 1');
    });

    expect(query).toHaveBeenCalledOnce();
    expect(() => access.database(context)).toThrow('TRANSACTION_CONTEXT_INACTIVE');
    expect(() => database!.query('select 1')).toThrow('TRANSACTION_CONTEXT_INACTIVE');
  });

  it('rejects write SQL through a read context', async () => {
    const access = new PgTransactionAccess();
    const context = createTransactionContext(transactionValues('read'));
    const query = vi.fn(async () => result([]));

    await access.withActiveContext(context, { query } as Transaction, async () => {
      const database = access.database(context);
      expect(() => database.query('update ordering.orderrecord set version=version+1'))
        .toThrow('READ_TRANSACTION_WRITE_FORBIDDEN');
    });

    expect(query).not.toHaveBeenCalled();
  });
});

describe('PgUnitOfWork command transaction invariants', () => {
  it('keeps SERIALIZABLE, PgContext-before-callback, and four retry attempts for 40001/40P01', async () => {
    const attempts: string[][] = [];
    let active: string[] = [];
    const client = {
      query: vi.fn(async (text: string) => {
        active.push(text);
        if (text.includes('pg_advisory_unlock')) return result([{ released: true }]);
        return result([]);
      }),
      release: vi.fn(),
    } as unknown as PoolClient;
    const pool = {
      connect: vi.fn(async () => {
        active = [];
        attempts.push(active);
        return client;
      }),
    } as unknown as DatabasePool;
    let callbacks = 0;

    const committed = await new PgUnitOfWork(pool).execute({
      tenant: 'tenant:one', membership: 'membership:one', scope: 'mall:one', actor: 'member:one',
      trace: 'trace:one', workload: 'command',
    }, async () => {
      callbacks += 1;
      active.push('business-callback');
      if (callbacks < 4) throw Object.assign(new Error('retry'), { code: callbacks % 2 === 1 ? '40001' : '40P01' });
      return 'committed';
    });

    expect(committed).toBe('committed');
    expect(callbacks).toBe(4);
    expect(pool.connect).toHaveBeenCalledTimes(4);
    for (const [attemptIndex, attempt] of attempts.entries()) {
      const business = attempt.indexOf('business-callback');
      const lock = index(attempt, 'pg_advisory_lock');
      const begin = index(attempt, 'begin isolation level serializable');
      const finish = index(attempt, attemptIndex === 3 ? 'commit' : 'rollback');
      const unlock = index(attempt, 'pg_advisory_unlock');
      expect(lock).toBeLessThan(begin);
      expect(business).toBeGreaterThan(1);
      expect(attempt.slice(begin + 1, business).every((sql) => sql.startsWith('select set_config'))).toBe(true);
      expect(business).toBeLessThan(finish);
      expect(finish).toBeLessThan(unlock);
    }
  });
});

function aftersaleRequest(): OperationRequest {
  return {
    type: 'order.aftersales.apply',
    access: {
      actor: { id: 'member:one', session: 'session:one', membership: 'membership:one', credentialVersion: 1,
        accessVersion: 1, target: 'storefront', assurance: { level: 2 } },
      membership: { id: 'membership:one', active: true, accessVersion: 1, denies: [], grants: [] },
      scope: { kind: 'owner', id: 'member:one', tenant: 'tenant:one', path: [] },
      accessVersion: 1, capabilities: [], assurance: { level: 2 }, trace: 'trace:aftersale',
    },
    input: { path: { orderid: 'order:one' }, query: {}, headers: {}, body: { reason: 'damaged' }, rawBody: '{"reason":"damaged"}',
      deadline: Date.now() + 1_000, signal: new AbortController().signal, idempotency: 'aftersale:one' },
  };
}

function orderCreateRequest(): OperationRequest {
  return {
    type: 'order.orders.create',
    access: {
      actor: { id: 'member:one', session: 'session:one', membership: 'membership:one', credentialVersion: 1,
        accessVersion: 7, target: 'storefront', assurance: { level: 2 } },
      membership: { id: 'membership:one', active: true, accessVersion: 7, denies: [], grants: [] },
      scope: { kind: 'owner', id: 'member:one', tenant: 'tenant:one', path: [] },
      accessVersion: 7, capabilities: [], assurance: { level: 2 }, trace: 'trace:order-create',
    },
    input: { path: {}, query: {}, headers: {}, body: { quote: 'quote:one' }, rawBody: '{"quote":"quote:one"}',
      deadline: Date.now() + 1_000, signal: new AbortController().signal, idempotency: 'order-create:one' },
  };
}

function transactionValues<M extends 'read' | 'write'>(mode: M): TransactionContextValues<M> {
  return {
    id: `transaction:${mode}`, mode, lineId: 'self', nodeId: 'self', sovereigntyTier: 'sovereign',
    hostSovereignNodeId: 'self', realmRef: 'self', scope: 'mall:one', membershipId: 'membership:one',
    actorId: 'member:one', accessVersion: 1, lineageDigest: 'pending:SFL-34', manifestDigest: 'manifest:test',
    runtimeInstanceId: 'runtime:test', operation: 'order.orders.create', trace: 'trace:test',
    deadline: Date.now() + 1_000, signal: new AbortController().signal,
  };
}

function result(rows: readonly Record<string, unknown>[]): QueryResult<Record<string, unknown>> {
  return { rows, rowCount: rows.length } as unknown as QueryResult<Record<string, unknown>>;
}

function index(values: readonly string[], fragment: string): number {
  return values.findIndex((value) => value.includes(fragment));
}

function lastIndex(values: readonly string[], fragment: string): number {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    if (values[index]?.includes(fragment)) return index;
  }
  return -1;
}
