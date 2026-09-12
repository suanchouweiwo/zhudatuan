import type { MembershipAccess } from '@shop/authz';
import type { Clock } from '@shop/kernel';
import { DomainError } from '../domain/DomainError';
import type { AccessContext } from './AccessContext';
import { requireMembershipConsumptionContext, type MembershipConsumptionContext } from './AccessContext';
import type { ScopeResolver } from './ScopeResolver';
import type { SessionResolver } from './SessionResolver';
import { StepupPolicy } from './StepupPolicy';
import type { DecisionSink } from './DecisionSink';
import { assertRiskAllowed, type RiskGate } from './RiskGate';
import type { ActionProofVerifier } from './ActionProof';
import { ResolveMallContext } from '../../modules/mall';
import type { GovernanceResolver } from './GovernanceResolver';
import type { OperationAvailabilityResolver } from './OperationAvailability';

export interface MembershipResolver {
  resolve(actor: string, context?: MembershipConsumptionContext): Promise<MembershipAccess | MembershipSnapshot>;
}

export interface MembershipSnapshot {
  readonly access: MembershipAccess;
  readonly evaluatedAt: Date;
}

export interface AccessVersionResolver {
  resolve(membership: string, context?: MembershipConsumptionContext): Promise<number>;
}

export interface CapabilityResolver {
  resolve(membership: string, context?: MembershipConsumptionContext): Promise<readonly string[]>;
}

export class AccessPipeline {
  private readonly mallContexts = new ResolveMallContext();

  constructor(
    private readonly sessions: SessionResolver,
    private readonly memberships: MembershipResolver,
    _versions: AccessVersionResolver,
    private readonly scopes: ScopeResolver,
    private readonly capabilities: CapabilityResolver,
    _availability: OperationAvailabilityResolver,
    _clock: Clock,
    _risk: RiskGate,
    private readonly decisions: DecisionSink,
    _stepup = new StepupPolicy(),
    _actionProof?: ActionProofVerifier,
    private readonly governance?: GovernanceResolver
  ) {}

  async authorize(headers: Readonly<Record<string, string>>, operation: string, permission: string, resource?: string): Promise<AccessContext> {
    void permission;
    const actor = await this.sessions.resolve(headers);
    const trace = headers['x-trace-id'] ?? actor.session;
    const consumptionContext = requireMembershipConsumptionContext(actor);
    const resolvedMembership = await this.memberships.resolve(actor.membership, consumptionContext);
    const membership = isMembershipSnapshot(resolvedMembership) ? resolvedMembership.access : resolvedMembership;
    if (membership.id !== actor.membership || !membership.active) {
      throw new DomainError('MEMBERSHIP_INACTIVE', { reason: 'MEMBERSHIP_CONTEXT_MISMATCH' });
    }
    const scopeHint = headers['x-scope-hint'];
    const scope = await this.scopes.resolve(actor, operation, resource, scopeHint);
    const governance = await this.governance?.resolve(actor, membership, scope);
    const mallContext = this.mallContexts.resolve(scope, membership, scopeHint);
    const capabilities = await this.capabilities.resolve(membership.id, consumptionContext);
    await this.decisions.append({ actor, operation, scope, outcome: 'allow', reason: 'AUTHENTICATED_SCOPE', trace,
      ...(resource === undefined ? {} : { resource }) }).catch(() => undefined);
    return {
      actor,
      membership,
      scope,
      ...(governance === undefined ? {} : { governance }),
      ...(mallContext === null ? {} : { mallContext, mall_id: mallContext.mall_id }),
      accessVersion: membership.accessVersion,
      capabilities,
      assurance: actor.assurance,
      trace,
    };
  }
}

function isMembershipSnapshot(value: MembershipAccess | MembershipSnapshot): value is MembershipSnapshot {
  return 'access' in value && 'evaluatedAt' in value;
}
