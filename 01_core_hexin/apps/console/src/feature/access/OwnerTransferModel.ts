import type { TransferConfiguration as TransferCommandConfiguration } from './OwnerTransferQuery';
import type { OwnershipState } from './OwnerTransferSchema';

export type TransferAction = 'create' | 'accept' | 'cancel';
export interface TransferFlow {
  readonly action: TransferAction;
  readonly targetMembership: string;
  readonly formerOwnerMode: 'retain_admin' | 'remove_admin';
  readonly formerOwnerRole: string;
  readonly reason: string;
  readonly error?: string | undefined;
}

export function configuration(flow: TransferFlow): TransferCommandConfiguration {
  return {
    targetMembership: flow.targetMembership,
    formerOwnerMode: flow.formerOwnerMode,
    ...(flow.formerOwnerMode === 'retain_admin' ? { formerOwnerRole: flow.formerOwnerRole } : {}),
  };
}

export function flowReady(flow: TransferFlow, ownership: OwnershipState | undefined): boolean {
  if (ownership === undefined) return false;
  if (flow.action === 'cancel') return ownership.pending !== null;
  if (flow.action === 'accept') return ownership.pending?.targetMembership === flow.targetMembership;
  if (!ownership.candidates.some(({ membership }) => membership === flow.targetMembership)) return false;
  return flow.formerOwnerMode === 'remove_admin'
    || ownership.formerOwnerRoles.some(({ id }) => id === flow.formerOwnerRole);
}

export function formerOwnerLabel(mode: 'retain_admin' | 'remove_admin'): string {
  return mode === 'retain_admin' ? '卸下 Owner，保留所选管理员角色' : '卸下 Owner，同时移除后台管理员身份';
}
