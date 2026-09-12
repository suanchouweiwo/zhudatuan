import type { MembershipAccess, Scope } from '@shop/authz';
import { OperationCatalog } from '@shop/contract';
import { DomainError } from '../domain/DomainError';
import type { AccessContext } from './AccessContext';
import { requireMembershipConsumptionContext, type MembershipConsumptionContext } from './AccessContext';
import type { ScopeResolver } from './ScopeResolver';
import type { SessionResolver } from './SessionResolver';
import { ResolveMallContext } from '../../modules/mall';
import type { GovernanceResolver } from './GovernanceResolver';

export interface MembershipResolver {
  resolve(actor: string, context?: MembershipConsumptionContext): Promise<MembershipAccess | MembershipSnapshot>;
}

export interface MembershipSnapshot {
  readonly access: MembershipAccess;
  readonly evaluatedAt: Date;
}

export class AccessPipeline {
  private readonly mallContexts = new ResolveMallContext();

  constructor(
    private readonly sessions: SessionResolver,
    private readonly memberships: MembershipResolver,
    private readonly scopes: ScopeResolver,
    private readonly governance?: GovernanceResolver
  ) {}

  async authorize(headers: Readonly<Record<string, string>>, operation: string, resource?: string): Promise<AccessContext> {
    const actor = await this.sessions.resolve(headers);
    const trace = headers['x-trace-id'] ?? actor.session;
    assertAudienceTarget(operation, actor.target);
    const consumptionContext = requireMembershipConsumptionContext(actor);
    const resolvedMembership = await this.memberships.resolve(actor.membership, consumptionContext);
    const membership = isMembershipSnapshot(resolvedMembership) ? resolvedMembership.access : resolvedMembership;
    if (membership.id !== actor.membership || !membership.active) {
      throw new DomainError('MEMBERSHIP_INACTIVE', { reason: 'MEMBERSHIP_CONTEXT_MISMATCH' });
    }
    const scopeHint = headers['x-scope-hint'];
    const scope = await this.scopes.resolve(actor, operation, resource, scopeHint);
    if (!membership.grants.some((grant) => contains(grant.scope, scope))) {
      throw new DomainError('SCOPE_DENIED');
    }
    const governance = await this.governance?.resolve(actor, membership, scope);
    const mallContext = this.mallContexts.resolve(scope, membership, scopeHint);
    return {
      actor,
      membership,
      scope,
      ...(governance === undefined ? {} : { governance }),
      ...(mallContext === null ? {} : { mallContext, mall_id: mallContext.mall_id }),
      accessVersion: membership.accessVersion,
      assurance: actor.assurance,
      trace,
    };
  }
}

function assertAudienceTarget(operation: string, target: AccessContext['actor']['target']): void {
  const audience = OperationCatalog.get(operation).audience;
  if (audience === 'operator' && target !== 'console') {
    throw new DomainError('PERMISSION_DENIED', { reason: 'AUDIENCE_TARGET_MISMATCH', audience, target });
  }
}

function contains(grant: Scope, resource: Scope): boolean {
  if (grant.kind === 'platform') return true;
  if (grant.kind === 'self') return resource.kind === 'self' && grant.id === resource.id;
  if (grant.kind === 'owner') return resource.kind === 'owner' && grant.id === resource.id;
  if (grant.tenant !== undefined && resource.tenant !== grant.tenant) return false;
  return grant.id === resource.id
    || resource.path.some((ancestor) => ancestor.kind === grant.kind && ancestor.id === grant.id);
}

function isMembershipSnapshot(value: MembershipAccess | MembershipSnapshot): value is MembershipSnapshot {
  return 'access' in value && 'evaluatedAt' in value;
}
