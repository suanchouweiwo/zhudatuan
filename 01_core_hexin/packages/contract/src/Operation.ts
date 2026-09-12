export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];
export type OperationAudience = 'public' | 'member' | 'operator' | 'provider';
export type OperationAvailability = 'runtime' | 'frozen';
export type OperationExecution = 'sync' | 'async';
export type OperationIdempotency = 'none' | 'required';
export type OperationPath = `/api/v1/${string}` | `/health/${string}`;
export type OperationSchemaFidelity = 'named' | 'structural';
export type OperationVersionPolicy = 'none' | 'optional' | 'required';
export type OperationWritePath = 'none' | 'transactional' | 'durable' | 'provider';
export type OperationNodeProfile = 'operating_mall' | 'consumer';

export interface Operation {
  readonly id: string;
  readonly method: HttpMethod;
  readonly path: OperationPath;
  readonly module: string;
  readonly audience: OperationAudience;
  readonly idempotent: boolean;
  readonly idempotency: OperationIdempotency;
  readonly expectedVersion: OperationVersionPolicy;
  readonly execution: OperationExecution;
  readonly availability: OperationAvailability;
  readonly summary: string;
  readonly schema: OperationSchemaFidelity;
  readonly title?: string;
  readonly targets?: readonly string[];
  readonly node_profiles_allowed?: readonly OperationNodeProfile[];
  readonly requestSchema?: string;
  readonly responseSchema?: string;
  readonly errorUnion?: readonly string[];
  readonly capability?: string;
  readonly scope_resolver_ref?: string;
  readonly idempotencyScope?: string;
  readonly assuranceLevel?: number;
  readonly makerChecker?: boolean;
  readonly sensitiveFields?: readonly string[];
  readonly csrfPolicy?: 'none' | 'session';
  readonly originPolicy?: 'public' | 'same-node';
  readonly targetPolicy?: 'public' | 'resolved-node';
  readonly responseMode?: 'json' | 'empty';
  readonly cachePolicy?: 'none' | 'private' | 'public';
  readonly rateClass?: 'low' | 'elevated' | 'high' | 'critical';
  readonly timeout?: number;
  readonly sdk?: string;
  readonly writePath?: OperationWritePath;
  readonly stateMachine?: string;
  readonly businessNumber?: string;
  readonly operationHash?: string;
  readonly requirements: readonly string[];
}

export function operation<const T extends Operation>(
  definition: T,
): Readonly<T> & Operation {
  if (!/^[a-z]+(?:\.[a-z]+)+$/.test(definition.id)) throw new Error('OPERATION_ID_INVALID');
  if (!definition.path.startsWith('/api/v1/') && !definition.path.startsWith('/health/')) throw new Error('OPERATION_PATH_INVALID');
  if (definition.summary.trim().length === 0) throw new Error('OPERATION_SUMMARY_INVALID');

  return Object.freeze({
    ...definition,
    ...(definition.targets === undefined ? {} : { targets: Object.freeze([...definition.targets]) }),
    ...(definition.node_profiles_allowed === undefined ? {} : { node_profiles_allowed: Object.freeze([...definition.node_profiles_allowed]) }),
    ...(definition.errorUnion === undefined ? {} : { errorUnion: Object.freeze([...definition.errorUnion]) }),
    ...(definition.sensitiveFields === undefined ? {} : { sensitiveFields: Object.freeze([...definition.sensitiveFields]) }),
    requirements: Object.freeze([...definition.requirements]),
  }) as Readonly<T> & Operation;
}
