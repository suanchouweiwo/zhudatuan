import { z } from 'zod';
import { DatabaseIntegerSchema } from '../../shared/schema/DatabaseInteger';

export const OwnerIdentitySchema = z.object({
  membership: z.string().min(1), member: z.string().min(1), principal: z.string().min(1), displayName: z.string().min(1),
});
export const OwnerCandidateSchema = OwnerIdentitySchema.extend({
  roles: z.array(z.string().min(1)), accessVersion: DatabaseIntegerSchema,
});
export const FormerOwnerRoleSchema = z.object({
  id: z.string().min(1), name: z.string().min(1), version: DatabaseIntegerSchema,
});
const FormerOwnerModeSchema = z.enum(['retain_admin', 'remove_admin']);

export const OwnerTransferSchema = z.object({
  id: z.string().min(1),
  state: z.enum(['pending_acceptance', 'accepted', 'cancelled', 'expired']),
  sourceMembership: z.string().min(1),
  targetMembership: z.string().min(1),
  targetMember: z.string().min(1),
  targetPrincipal: z.string().min(1),
  targetDisplayName: z.string().min(1),
  formerOwnerMode: FormerOwnerModeSchema,
  formerOwnerRole: z.string().min(1).nullable(),
  version: DatabaseIntegerSchema,
});
export const OwnershipStateSchema = z.object({
  state: z.enum(['bootstrap_pending', 'active']),
  version: DatabaseIntegerSchema,
  owner: OwnerIdentitySchema.nullable(),
  candidates: z.array(OwnerCandidateSchema),
  formerOwnerRoles: z.array(FormerOwnerRoleSchema),
  pending: OwnerTransferSchema.nullable(),
});
export const OwnerTransferAcceptedSchema = z.object({
  state: z.literal('active'),
  version: DatabaseIntegerSchema,
  owner: OwnerIdentitySchema,
  transfer: OwnerTransferSchema.extend({ state: z.literal('accepted') }),
});

export type OwnershipState = z.infer<typeof OwnershipStateSchema>;
export type OwnerTransfer = z.infer<typeof OwnerTransferSchema>;
export type FormerOwnerMode = z.infer<typeof FormerOwnerModeSchema>;
