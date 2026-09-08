import { describe, expect, it } from 'vitest';
import { PRODUCTION_IDENTITY_NODE_REGISTRY } from '@shop/sdk/identity-node';
import type { DatabasePool } from '../foundation/persistence/Pool';
import { SERVER_NODE_MANIFEST_REGISTRY } from './ApiBootstrap';
import {
  assertIdentityNodeManifestRuntime,
  expectedIdentityNodeDatabaseManifest,
  type IdentityNodeDatabaseManifest,
} from './IdentityNodeManifestRuntime';

describe('identity node manifest runtime parity', () => {
  it('accepts only the database registry projected from the canonical manifest', async () => {
    const expected = expectedIdentityNodeDatabaseManifest();
    await expect(assertIdentityNodeManifestRuntime(pool(expected))).resolves.toBeUndefined();
    await expect(assertIdentityNodeManifestRuntime(pool({
      ...expected,
      targets: expected.targets.map((target, index) => index === 0
        ? { ...target, membership_client: `${target.membership_client}-drifted` }
        : target),
    }))).rejects.toThrow('IDENTITY_NODE_MANIFEST_RUNTIME_DRIFT');
  });

  it('checks only the generated runtime node instead of comparing the whole static registry', async () => {
    const manifest = SERVER_NODE_MANIFEST_REGISTRY.manifests[1]!;
    const node = PRODUCTION_IDENTITY_NODE_REGISTRY.nodes.find((candidate) => candidate.nodeId === manifest.node_id)!;
    const expected = expectedIdentityNodeDatabaseManifest(manifest, node);
    const statements: string[] = [];
    const database = pool(expected, statements);
    await expect(assertIdentityNodeManifestRuntime(database, manifest, node)).resolves.toBeUndefined();
    expect(statements).toHaveLength(3);
    expect(statements.every((statement) => statement.includes('where') && statement.includes('$1'))).toBe(true);
  });
});

function pool(manifest: IdentityNodeDatabaseManifest, statements: string[] = []): DatabasePool {
  return {
    query: async (statement: string) => {
      statements.push(statement);
      if (statement.includes('from identity.realmentry')) return result(manifest.entries);
      if (statement.includes('from identity.realmtarget')) return result(manifest.targets);
      if (statement.includes('from identity.realm')) return result(manifest.realms);
      throw new Error(`UNEXPECTED_QUERY:${statement}`);
    },
  } as unknown as DatabasePool;
}

function result(rows: readonly unknown[]) {
  return { rows, rowCount: rows.length, command: '', oid: 0, fields: [] };
}
