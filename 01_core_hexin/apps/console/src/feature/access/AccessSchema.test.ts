import { describe, expect, it } from 'vitest';
import { AccessPageSchema } from './AccessSchema';

const mallScope = Object.freeze({
  kind: 'mall' as const,
  id: 'mall:test',
  name: '测试商城',
});

describe('AccessPageSchema', () => {
  it('accepts authoritative self-service and L1 owner assignments', () => {
    const page = AccessPageSchema.parse({
      items: [{
        id: 'membership:owner',
        status: 'active',
        access_version: 2,
        member_id: 'member:owner',
        display_name: 'Owner',
        employee_no: null,
        roles: [{
          role: 'role:self',
          name: 'Self Service',
          scope: null,
          scope_source: 'inherited',
          effective_at: '2026-09-02T23:20:23.425799+00:00',
          expires: null,
        }, {
          role: 'role-l1-owner-v1:tenant:test',
          name: 'L1 Owner',
          scope: mallScope,
          scope_source: 'l1_owner',
          effective_at: '2026-09-05T19:03:07.382134+00:00',
          expires: null,
        }],
        scopes: [],
        denies: [],
        effective_permissions: ['access.center.read'],
      }],
      count: 1,
      roles: [],
    });

    expect(page.items[0]?.roles).toMatchObject([
      { role: 'role:self', scope: null, scope_source: 'inherited' },
      { role: 'role-l1-owner-v1:tenant:test', scope: mallScope, scope_source: 'l1_owner' },
    ]);
  });
});
