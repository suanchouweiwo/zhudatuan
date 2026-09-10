const txBrand: unique symbol = Symbol('shop.transaction-context');

export interface TransactionContext<M extends 'read' | 'write'> {
  readonly [txBrand]: M;
  readonly id: string;
  readonly mode: M;
  readonly lineId: string;
  readonly nodeId: string;
  readonly sovereigntyTier: 'sovereign' | 'hosted';
  readonly hostSovereignNodeId: string;
  readonly realmRef: string;
  readonly scope: string;
  readonly membershipId: string;
  readonly actorId: string;
  readonly accessVersion: number;
  readonly lineageDigest: string;
  readonly manifestDigest: string;
  readonly runtimeInstanceId: string;
  readonly operation: string;
  readonly trace: string;
  readonly deadline: number;
  readonly signal: AbortSignal;
}

export type ReadTx = TransactionContext<'read'> | TransactionContext<'write'>;
export type WriteTx = TransactionContext<'write'>;
export type TransactionContextValues<M extends 'read' | 'write'> = Omit<TransactionContext<M>, typeof txBrand>;

export function createTransactionContext<M extends 'read' | 'write'>(values: TransactionContextValues<M>): TransactionContext<M> {
  return Object.freeze({ ...values, [txBrand]: values.mode }) as TransactionContext<M>;
}

export function isTransactionContext(value: unknown): value is ReadTx {
  return typeof value === 'object' && value !== null && txBrand in value;
}
