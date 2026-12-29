-- Apply after 0006. Existing locations stay hidden until their creator opts in.
alter table public.memories add column public_location_name_consent boolean not null default false;
alter table public.yearly_recaps
  add column audio_path text,
  add column audio_mime text check (audio_mime is null or audio_mime in ('audio/mpeg','audio/wav','audio/ogg')),
  add column audio_publish_consent boolean not null default false,
  add column audio_rights_attested_at timestamptz,
  add column audio_rights_basis text check (audio_rights_basis is null or audio_rights_basis in ('original','licensed')),
  add column audio_license_note text check (audio_license_note is null or length(audio_license_note) <= 300),
  add constraint recap_audio_complete check ((audio_path is null and audio_mime is null and audio_rights_attested_at is null and audio_rights_basis is null and audio_license_note is null and audio_publish_consent=false)
    or (audio_path is not null and audio_mime is not null and audio_rights_attested_at is not null and audio_rights_basis is not null)),
  add constraint recap_audio_path_scoped check (audio_path is null or audio_path like group_id::text || '/' || year::text || '/%.audio');

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('recap-audio','recap-audio',false,4194304,array['audio/mpeg','audio/wav','audio/ogg'])
on conflict (id) do update set public=false,file_size_limit=4194304,allowed_mime_types=excluded.allowed_mime_types;
alter table public.media_cleanup_queue drop constraint media_cleanup_queue_bucket_check;
alter table public.media_cleanup_queue add constraint media_cleanup_queue_bucket_check
  check (bucket in ('memory-originals','memory-previews','yearbook-copies','recap-audio'));
