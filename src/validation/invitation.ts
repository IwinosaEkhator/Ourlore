import { z } from 'zod';
export const invitationEmail = z.string().trim().email().max(254);
