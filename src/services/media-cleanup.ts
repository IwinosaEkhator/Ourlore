import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
type Bucket='memory-originals'|'memory-previews'|'yearbook-copies'|'recap-audio';
export async function removeOrQueue(files:{bucket:Bucket;path:string}[]) {
  const admin=createAdminClient();
  for (const file of files) {
    const {error}=await admin.storage.from(file.bucket).remove([file.path]);
    if (error) await admin.from('media_cleanup_queue').upsert({bucket:file.bucket,storage_path:file.path},{onConflict:'bucket,storage_path'});
  }
}
