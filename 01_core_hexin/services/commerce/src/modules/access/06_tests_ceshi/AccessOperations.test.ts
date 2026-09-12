import type { PoolClient, QueryResult } from 'pg';
import { describe, expect, it } from 'vitest';
import { Container } from '../../../bootstrap/Container';
import type { ModuleContext } from '../../../bootstrap/ModuleRegistry';
import { AUDIT_SINK } from '../../../foundation/application/AuditSink';
import type { OperationRequest } from '../../../foundation/application/OperationHandler';
import { IDENTITY_SECURITY_KEYS } from '../../../foundation/infrastructure/SecretStore';
import { DATABASE_POOL, type DatabasePool } from '../../../foundation/persistence/Pool';
import type { AccessContext } from '../../../foundation/security/AccessContext';
import { accessOperations } from '../03_application_yingyong/AccessOperations';

describe('access identity directory', () => {
  it('reads scoped identity assignments without resolving permission catalogs', async () => {
    const harness = operationHarness();

    await expect(accessOperations(context(harness.pool)).invoke(centerRequest())).resolves.toMatchObject({ status: 200 });
    const query = harness.queries.find((text) => text.includes('from access.membership membership'));
    expect(query).toContain('from access.scopegrant scopegrant');
    expect(query).toContain('assignment.assigned_scope_id');
    expect(query).toContain("coalesce(assignment.scope_source,'inherited')");
    expect(query).not.toContain('access.resolve_membership(membership.id)');
    expect(query).not.toContain('effective_permissions');
    expect(query).toContain('from organization.unitclosure boundary');
    expect(query).toContain('boundary.ancestor_id=$1 and boundary.descendant_id=membership.organization_id');
    expect(query).not.toContain('membership.organization_id=$1');
  });

  it('returns the current-scope role directory without permission mappings', async () => {
    const role = { id: 'role:finance', name: '财务', status: 'active', version: 4,
      member_count: 3, governance: false, editable: true };
    const harness = operationHarness([role]);

    const response = await accessOperations(context(harness.pool)).invoke(centerRequest());

    expect(response).toMatchObject({ status: 200, body: { roles: [role] } });
    const query = harness.queries.find((text) => text.includes('from access.role role where role.scope_id=$1'));
    expect(query).not.toContain('access.rolepermission');
    expect(query).toContain('count(distinct assignment.membership_id)');
  });
});

function centerRequest(): OperationRequest {
  return {
    type: 'access.center.read',
    access: managerAccess(),
    input: {
      path: {}, query: {}, headers: {}, body: null, rawBody: '',
      deadline: Date.now() + 5_000, signal: new AbortController().signal,
    },
  };
}

function managerAccess(): AccessContext {
  const scope = { kind: 'mall' as const, id: 'mall-zhudatuan', tenant: 'tenant-zhudatuan', path: [] };
  return {
    actor: { id: 'principal:manager', session: 'session:manager', membership: 'membership:manager', credentialVersion: 1,
      accessVersion: 2, target: 'console', assurance: { level: 2 } },
    membership: { id: 'membership:manager', active: true, accessVersion: 2, grants: [{ scope }] },
    scope, accessVersion: 2, assurance: { level: 2 }, trace: 'trace:access-directory',
  };
}

function operationHarness(roleRows: readonly Record<string, unknown>[] = []): Readonly<{
  pool: DatabasePool;
  queries: readonly string[];
}> {
  const queries: string[] = [];
  const client = {
    query: async (text: string) => {
      queries.push(text);
      if (text.includes('from access.role role where role.scope_id=$1')) return result(roleRows);
      return result([]);
    },
    release: () => undefined,
  } as unknown as PoolClient;
  const pool: DatabasePool = {
    connect: async () => client,
    query: async () => result([]),
    workload: () => pool,
    end: async () => undefined,
  };
  return { pool, queries };
}

function context(pool: DatabasePool): ModuleContext {
  const container = new Container();
  container.bind(DATABASE_POOL, pool);
  container.bind(AUDIT_SINK, { record: async () => undefined, access: async () => undefined });
  container.bind(IDENTITY_SECURITY_KEYS, { identity: 'identity-key', session: 'session-key' });
  return { container } as unknown as ModuleContext;
}

function result(rows: readonly Record<string, unknown>[]): QueryResult {
  return { rows, rowCount: rows.length } as unknown as QueryResult;
}
