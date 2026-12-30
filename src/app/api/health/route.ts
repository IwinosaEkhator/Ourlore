import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET() {
  let healthy=false;
  try {
    const {error}=await createAdminClient().from('groups').select('id',{head:true}).limit(1);
    healthy=!error;
  } catch { healthy=false; }
  return NextResponse.json({status:healthy?'ok':'degraded'}, {
    status:healthy?200:503,
    headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'},
  });
}
