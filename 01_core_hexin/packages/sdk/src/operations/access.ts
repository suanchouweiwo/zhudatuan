// Generated from definitions/operations.yml. Do not edit.
import type { OperationId } from '@shop/contract';
import { ApiClient } from '../ApiClient';
import { FetchTransport } from '../FetchTransport';
import { bindOperation, defineContractOperation, type OperationExecutor, type OperationMethod } from '../OperationDescriptor';

export const ACCESS_OPERATION_IDS = /* @__PURE__ */ Object.freeze([
  "access.center.read",
  "access.administrators.members.read",
  "access.administrators.member.read",
  "access.administrators.scopes.manage",
  "access.administrators.members.note",
  "access.ownership.read",
  "access.ownership.transfers.preview",
  "access.ownership.transfers.create",
  "access.ownership.transfers.accept.preview",
  "access.ownership.transfers.accept",
  "access.ownership.transfers.cancel",
  "access.ownership.transfers.cancel.preview",
] as const satisfies readonly OperationId[]);

export interface AccessOperations {
  readonly centerRead: OperationMethod<"access.center.read">;
  readonly administratorsMembersRead: OperationMethod<"access.administrators.members.read">;
  readonly administratorsMemberRead: OperationMethod<"access.administrators.member.read">;
  readonly administratorsScopesManage: OperationMethod<"access.administrators.scopes.manage">;
  readonly administratorsMembersNote: OperationMethod<"access.administrators.members.note">;
  readonly ownershipRead: OperationMethod<"access.ownership.read">;
  readonly ownershipTransfersPreview: OperationMethod<"access.ownership.transfers.preview">;
  readonly ownershipTransfersCreate: OperationMethod<"access.ownership.transfers.create">;
  readonly ownershipTransfersAcceptPreview: OperationMethod<"access.ownership.transfers.accept.preview">;
  readonly ownershipTransfersAccept: OperationMethod<"access.ownership.transfers.accept">;
  readonly ownershipTransfersCancel: OperationMethod<"access.ownership.transfers.cancel">;
  readonly ownershipTransfersCancelPreview: OperationMethod<"access.ownership.transfers.cancel.preview">;
}

export function createFetchAccess(baseUrl: string): AccessOperations {
  return createAccessOperations(new ApiClient(baseUrl, new FetchTransport()));
}

export function createAccessOperations(client: OperationExecutor): AccessOperations {
  return Object.freeze({
    centerRead: bindCenterRead(client),
    administratorsMembersRead: bindAdministratorsMembersRead(client),
    administratorsMemberRead: bindAdministratorsMemberRead(client),
    administratorsScopesManage: bindAdministratorsScopesManage(client),
    administratorsMembersNote: bindAdministratorsMembersNote(client),
    ownershipRead: bindOwnershipRead(client),
    ownershipTransfersPreview: bindOwnershipTransfersPreview(client),
    ownershipTransfersCreate: bindOwnershipTransfersCreate(client),
    ownershipTransfersAcceptPreview: bindOwnershipTransfersAcceptPreview(client),
    ownershipTransfersAccept: bindOwnershipTransfersAccept(client),
    ownershipTransfersCancel: bindOwnershipTransfersCancel(client),
    ownershipTransfersCancelPreview: bindOwnershipTransfersCancelPreview(client),
  });
}

export function createFetchAccessCenterRead(baseUrl: string): OperationMethod<"access.center.read"> {
  return bindCenterRead(new ApiClient(baseUrl, new FetchTransport()));
}

function bindCenterRead(client: OperationExecutor): OperationMethod<"access.center.read"> {
  return bindOperation(client, defineContractOperation({"id":"access.center.read","method":"GET","path":"/api/v1/access/center","audience":"operator","idempotent":true,"idempotency":"none","expectedVersion":"none","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessAdministratorsMembersRead(baseUrl: string): OperationMethod<"access.administrators.members.read"> {
  return bindAdministratorsMembersRead(new ApiClient(baseUrl, new FetchTransport()));
}

function bindAdministratorsMembersRead(client: OperationExecutor): OperationMethod<"access.administrators.members.read"> {
  return bindOperation(client, defineContractOperation({"id":"access.administrators.members.read","method":"GET","path":"/api/v1/access/administrator-members","audience":"operator","idempotent":true,"idempotency":"none","expectedVersion":"none","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessAdministratorsMemberRead(baseUrl: string): OperationMethod<"access.administrators.member.read"> {
  return bindAdministratorsMemberRead(new ApiClient(baseUrl, new FetchTransport()));
}

function bindAdministratorsMemberRead(client: OperationExecutor): OperationMethod<"access.administrators.member.read"> {
  return bindOperation(client, defineContractOperation({"id":"access.administrators.member.read","method":"GET","path":"/api/v1/access/administrator-members/{nodeid}","audience":"operator","idempotent":true,"idempotency":"none","expectedVersion":"none","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessAdministratorsScopesManage(baseUrl: string): OperationMethod<"access.administrators.scopes.manage"> {
  return bindAdministratorsScopesManage(new ApiClient(baseUrl, new FetchTransport()));
}

function bindAdministratorsScopesManage(client: OperationExecutor): OperationMethod<"access.administrators.scopes.manage"> {
  return bindOperation(client, defineContractOperation({"id":"access.administrators.scopes.manage","method":"PUT","path":"/api/v1/access/administrators/{membershipid}/segment-scope","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessAdministratorsMembersNote(baseUrl: string): OperationMethod<"access.administrators.members.note"> {
  return bindAdministratorsMembersNote(new ApiClient(baseUrl, new FetchTransport()));
}

function bindAdministratorsMembersNote(client: OperationExecutor): OperationMethod<"access.administrators.members.note"> {
  return bindOperation(client, defineContractOperation({"id":"access.administrators.members.note","method":"POST","path":"/api/v1/access/administrator-members/{nodeid}/notes","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessOwnershipRead(baseUrl: string): OperationMethod<"access.ownership.read"> {
  return bindOwnershipRead(new ApiClient(baseUrl, new FetchTransport()));
}

function bindOwnershipRead(client: OperationExecutor): OperationMethod<"access.ownership.read"> {
  return bindOperation(client, defineContractOperation({"id":"access.ownership.read","method":"GET","path":"/api/v1/access/ownership","audience":"operator","idempotent":true,"idempotency":"none","expectedVersion":"none","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessOwnershipTransfersPreview(baseUrl: string): OperationMethod<"access.ownership.transfers.preview"> {
  return bindOwnershipTransfersPreview(new ApiClient(baseUrl, new FetchTransport()));
}

function bindOwnershipTransfersPreview(client: OperationExecutor): OperationMethod<"access.ownership.transfers.preview"> {
  return bindOperation(client, defineContractOperation({"id":"access.ownership.transfers.preview","method":"POST","path":"/api/v1/access/ownership/transfers/preview","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessOwnershipTransfersCreate(baseUrl: string): OperationMethod<"access.ownership.transfers.create"> {
  return bindOwnershipTransfersCreate(new ApiClient(baseUrl, new FetchTransport()));
}

function bindOwnershipTransfersCreate(client: OperationExecutor): OperationMethod<"access.ownership.transfers.create"> {
  return bindOperation(client, defineContractOperation({"id":"access.ownership.transfers.create","method":"POST","path":"/api/v1/access/ownership/transfers","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessOwnershipTransfersAcceptPreview(baseUrl: string): OperationMethod<"access.ownership.transfers.accept.preview"> {
  return bindOwnershipTransfersAcceptPreview(new ApiClient(baseUrl, new FetchTransport()));
}

function bindOwnershipTransfersAcceptPreview(client: OperationExecutor): OperationMethod<"access.ownership.transfers.accept.preview"> {
  return bindOperation(client, defineContractOperation({"id":"access.ownership.transfers.accept.preview","method":"POST","path":"/api/v1/access/ownership/transfers/{transferid}/accept/preview","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessOwnershipTransfersAccept(baseUrl: string): OperationMethod<"access.ownership.transfers.accept"> {
  return bindOwnershipTransfersAccept(new ApiClient(baseUrl, new FetchTransport()));
}

function bindOwnershipTransfersAccept(client: OperationExecutor): OperationMethod<"access.ownership.transfers.accept"> {
  return bindOperation(client, defineContractOperation({"id":"access.ownership.transfers.accept","method":"POST","path":"/api/v1/access/ownership/transfers/{transferid}/accept","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessOwnershipTransfersCancel(baseUrl: string): OperationMethod<"access.ownership.transfers.cancel"> {
  return bindOwnershipTransfersCancel(new ApiClient(baseUrl, new FetchTransport()));
}

function bindOwnershipTransfersCancel(client: OperationExecutor): OperationMethod<"access.ownership.transfers.cancel"> {
  return bindOperation(client, defineContractOperation({"id":"access.ownership.transfers.cancel","method":"POST","path":"/api/v1/access/ownership/transfers/{transferid}/cancel","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}

export function createFetchAccessOwnershipTransfersCancelPreview(baseUrl: string): OperationMethod<"access.ownership.transfers.cancel.preview"> {
  return bindOwnershipTransfersCancelPreview(new ApiClient(baseUrl, new FetchTransport()));
}

function bindOwnershipTransfersCancelPreview(client: OperationExecutor): OperationMethod<"access.ownership.transfers.cancel.preview"> {
  return bindOperation(client, defineContractOperation({"id":"access.ownership.transfers.cancel.preview","method":"POST","path":"/api/v1/access/ownership/transfers/{transferid}/cancel/preview","audience":"operator","idempotent":true,"idempotency":"required","expectedVersion":"optional","execution":"sync","availability":"runtime"}));
}
