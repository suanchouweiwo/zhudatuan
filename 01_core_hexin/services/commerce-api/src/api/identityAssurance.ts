import { callRpc } from './supabase';
import type { WorkerEnv } from './types';

export interface MemberAssurance {
  level: 'account' | 'phone';
  accountAuthenticated: boolean;
  accountAuthenticatedAt: string;
  phoneVerified: boolean;
  phoneVerifiedAt: string | null;
  phoneVerificationMethod: string | null;
  paymentEligible: boolean;
  restrictedCapabilities: string[];
}

export async function loadMemberAssurance(env: WorkerEnv, memberId: string): Promise<MemberAssurance | null> {
  return callRpc<MemberAssurance | null>(env, 'api_member_assurance', {
    p_member_id: memberId,
  });
}
