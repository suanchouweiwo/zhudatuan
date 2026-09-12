import {
  createFetchAccessOwnershipRead,
  createFetchAccessOwnershipTransfersAccept,
  createFetchAccessOwnershipTransfersCancel,
  createFetchAccessOwnershipTransfersCreate,
} from '@shop/sdk/access';
import type { ConsoleContext } from '../../entity/session/ConsoleSession';
import { consoleCommand, consoleRequest } from '../../shared/api/Client';
import { appConfig } from '../../shared/config/AppConfig';
import { OwnerTransferAcceptedSchema, OwnerTransferSchema, OwnershipStateSchema, type FormerOwnerMode } from './OwnerTransferSchema';

const ownershipRead = createFetchAccessOwnershipRead(appConfig.apiBaseUrl);
const transferCreate = createFetchAccessOwnershipTransfersCreate(appConfig.apiBaseUrl);
const transferAccept = createFetchAccessOwnershipTransfersAccept(appConfig.apiBaseUrl);
const transferCancel = createFetchAccessOwnershipTransfersCancel(appConfig.apiBaseUrl);

export interface TransferConfiguration {
  readonly targetMembership: string;
  readonly formerOwnerMode: FormerOwnerMode;
  readonly formerOwnerRole?: string;
}

export const ownershipKey = (context: ConsoleContext) => Object.freeze([
  'console', context.scope.kind, context.scope.id, context.session.accessVersion, 'access.ownership.read',
] as const);

export async function readOwnership(context: ConsoleContext, signal?: AbortSignal) {
  const value = await ownershipRead({}, consoleRequest(context.scope, signal, context.session.accessVersion));
  return OwnershipStateSchema.parse(value);
}

export async function createTransfer(context: ConsoleContext, configuration: TransferConfiguration,
  ownershipVersion: number, signal?: AbortSignal) {
  const value = await transferCreate({ body: transferBody(configuration) }, command(context, ownershipVersion, signal));
  return OwnerTransferSchema.parse(value);
}

export async function acceptTransfer(context: ConsoleContext, transferId: string,
  transferVersion: number, signal?: AbortSignal) {
  const value = await transferAccept({ path: { transferid: transferId }, body: {} },
    command(context, transferVersion, signal));
  return OwnerTransferAcceptedSchema.parse(value);
}

export async function cancelTransfer(context: ConsoleContext, transferId: string,
  transferVersion: number, reason: string, signal?: AbortSignal) {
  const value = await transferCancel(
    { path: { transferid: transferId }, body: { reason: reason.trim() || '用户取消' } },
    command(context, transferVersion, signal),
  );
  return OwnerTransferSchema.parse(value);
}

function transferBody(configuration: TransferConfiguration) {
  return {
    targetMembership: configuration.targetMembership,
    formerOwnerMode: configuration.formerOwnerMode,
    ...(configuration.formerOwnerRole === undefined ? {} : { formerOwnerRole: configuration.formerOwnerRole }),
  };
}

function command(context: ConsoleContext, expectedVersion: number, signal?: AbortSignal) {
  if (context.session.csrf === undefined) throw new Error('OWNER_TRANSFER_CSRF_MISSING');
  return consoleCommand(context.scope, {
    ...(signal === undefined ? {} : { signal }),
    accessVersion: context.session.accessVersion,
    expectedVersion,
    csrfToken: context.session.csrf,
  });
}
