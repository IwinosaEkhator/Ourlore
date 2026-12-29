import { z } from 'zod';
export const memorySchema=z.object({
  title:z.string().trim().min(1).max(120),
  story:z.string().trim().max(10000),
  starts_at:z.string().regex(/^(|\d{4}-\d{2}-\d{2}T\d{2}:\d{2})$/),
  location_name:z.string().trim().max(160),
  latitude:z.union([z.literal(''),z.coerce.number().min(-90).max(90)]),
  longitude:z.union([z.literal(''),z.coerce.number().min(-180).max(180)]),
  category:z.enum(['hangout','moment','celebration','trip','other']),
});
export const uuid=z.string().uuid();
export function parseAttendees(values:FormDataEntryValue[]) {
  return [...new Set(values.filter((v):v is string=>typeof v==='string' && uuid.safeParse(v).success))].slice(0,100);
}
