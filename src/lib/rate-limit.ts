import 'server-only';
import { createHash } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';

export async function consumeRateLimit(scope:string, identity:string, maxHits:number, windowSeconds:number) {
  const digest=createHash('sha256').update(`${scope}:${identity.trim().toLowerCase()}`).digest('hex');
  const {data,error}=await createAdminClient().rpc('consume_request_limit',{
    target_scope:scope,target_hash:digest,max_hits:maxHits,window_seconds:windowSeconds,
  });
  if(error)throw new Error('Rate limit check unavailable. Apply migration 0009 and retry.');
  return data===true;
}
