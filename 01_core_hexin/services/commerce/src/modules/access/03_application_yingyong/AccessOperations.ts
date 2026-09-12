import { randomUUID } from 'node:crypto';
import type { ModuleContext } from '../../../bootstrap/ModuleRegistry';
import { AUDIT_SINK } from '../../../foundation/application/AuditSink';
import { ModuleOperations, requireAccess, type OperationDatabase } from '../../../foundation/application/ModuleOperations';
import type { OperationRequest } from '../../../foundation/application/OperationHandler';
import { bodyRecord, textField } from '../../../foundation/interface/Validation';
import { DATABASE_POOL } from '../../../foundation/persistence/Pool';
import { accessPort, type OwnershipTransferInput } from '../01_public_gongkai/AccessPort';
import { accessOperatorReadActions } from './AccessReadOperations';
import { administratorSegmentWriteActions } from './AdministratorSegmentOperations';

export function accessOperations(context: ModuleContext): ModuleOperations {
  const pool = context.container.get(DATABASE_POOL);
  return new ModuleOperations('access', pool, context.container.get(AUDIT_SINK), {
    ...accessOperatorReadActions(),
    ...administratorSegmentWriteActions(),
    'access.ownership.read': async (request, database) => {
      const access = requireAccess(request);
      return { status: 200, body: await accessPort.ownership(database, access.membership.id) };
    },
    'access.ownership.transfers.create': async (request, database) => {
      const access = requireAccess(request);
      const expectedVersion = requireExpectedVersion(request);
      const snapshot = await accessPort.createTransferSnapshot(database, access.membership.id, transferInput(request), expectedVersion);
      const transfer = await accessPort.createOwnerTransfer(database, `owner-transfer:${randomUUID()}`,
        access.actor.id, access.actor.session, snapshot);
      await publishOwnerEvent(database, 'access.owner.transfer.initiated', String(transfer.id), access.trace, transfer);
      return { status: 201, body: transfer, headers: { etag: `"${String(transfer.version)}"` } };
    },
    'access.ownership.transfers.accept': async (request, database) => {
      const access = requireAccess(request);
      const expectedVersion = requireExpectedVersion(request);
      const transfer = request.input.path.transferid!;
      const snapshot = await accessPort.transferSnapshot(database, transfer, access.membership.id, expectedVersion, 'accept');
      const accepted = await accessPort.acceptOwnerTransfer(database, transfer, access.actor.id, access.actor.session, snapshot);
      await publishOwnerEvent(database, 'access.owner.transferred', transfer, access.trace, {
        transfer, previousOwnerMembership: snapshot.sourceMembership, ownerMembership: snapshot.targetMembership,
        ownershipVersion: accepted.ownershipVersion,
      });
      const ownership = await accessPort.ownership(database, snapshot.targetMembership);
      return { status: 200, body: { ...ownership, transfer: accepted }, headers: { etag: `"${String(accepted.version)}"` } };
    },
    'access.ownership.transfers.cancel': async (request, database) => {
      const access = requireAccess(request);
      const expectedVersion = requireExpectedVersion(request);
      const transfer = request.input.path.transferid!;
      const reason = transferReason(request);
      const snapshot = await accessPort.transferSnapshot(database, transfer, access.membership.id, expectedVersion, 'cancel');
      const cancelled = await accessPort.cancelOwnerTransfer(database, transfer, access.actor.id, snapshot, reason);
      await publishOwnerEvent(database, 'access.owner.transfer.cancelled', transfer, access.trace, cancelled);
      return { status: 200, body: cancelled, headers: { etag: `"${String(cancelled.version)}"` } };
    },
  });
}

function transferInput(request: OperationRequest): OwnershipTransferInput {
  const body = bodyRecord(request);
  const mode = textField(body, 'formerOwnerMode');
  if (mode !== 'retain_admin' && mode !== 'remove_admin') throw new Error('VALIDATION_FAILED:formerOwnerMode');
  const role = typeof body.formerOwnerRole === 'string' && body.formerOwnerRole.trim() ? body.formerOwnerRole.trim() : null;
  if ((mode === 'retain_admin') !== (role !== null)) throw new Error('OWNER_TRANSFER_ROLE_INVALID');
  return Object.freeze({ targetMembership: textField(body, 'targetMembership'), formerOwnerMode: mode, formerOwnerRole: role });
}

function requireExpectedVersion(request: OperationRequest): number {
  if (request.input.expectedVersion === undefined) throw new Error('EXPECTED_VERSION_REQUIRED');
  return request.input.expectedVersion;
}

function transferReason(request: OperationRequest): string {
  const value = bodyRecord(request).reason;
  if (value === undefined || value === null || value === '') return '用户取消';
  if (typeof value !== 'string' || value.trim().length > 500) throw new Error('VALIDATION_FAILED:reason');
  return value.trim() || '用户取消';
}

async function publishOwnerEvent(database: OperationDatabase, type: string, aggregate: string,
  trace: string, payload: unknown): Promise<void> {
  await database.query(`insert into runtime.outbox(id,event_type,event_version,aggregate_type,aggregate_id,scope_id,payload,trace_id,occurred_at,available_at)
    values($1,$2,1,'access',$3,'tenant-zhudatuan',$4::jsonb,$5,clock_timestamp(),clock_timestamp())`,
  [`event:${randomUUID()}`, type, aggregate, JSON.stringify(payload), trace]);
}
