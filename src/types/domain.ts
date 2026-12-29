export type MembershipRole = 'owner' | 'member';
export type PublicationState = 'draft' | 'published';
export type GroupId = string;
export type PublicNamePreference = 'display_name' | 'nickname';
export type FriendProfile = {
  user_id: string;
  display_name: string | null;
  nickname: string | null;
  biography: string | null;
  birthday: string | null;
  favourite_memory: string | null;
  personal_quote: string | null;
  avatar_path: string | null;
  cover_path: string | null;
  yearbook_visible: boolean;
  birthday_visible: boolean;
  public_name_preference: PublicNamePreference;
};

export type MemoryVisibility = 'private' | 'draft' | 'public';
export type MemoryCategory = 'hangout' | 'moment' | 'celebration' | 'trip' | 'other';
export type Memory = {
  id: string;
  group_id: GroupId;
  creator_id: string;
  title: string;
  story: string;
  starts_at: string | null;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  category: MemoryCategory;
  visibility: MemoryVisibility;
  cover_media_id: string | null;
};
export type MemoryMedia = {
  id: string;
  group_id: GroupId;
  memory_id: string;
  uploader_id: string;
  kind: 'photo' | 'video';
  caption: string;
  mime_type: string;
  byte_size: number;
  preview_bytes: number;
  duration_seconds: number | null;
  is_group_picture: boolean;
};
