import type { AuthenticatedActor } from './AccessContext';

export interface SessionResolver {
  resolve(headers: Readonly<Record<string, string>>): Promise<AuthenticatedActor>;
}
