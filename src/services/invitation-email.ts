import 'server-only';
import { invitationMessage } from './invitation-template';

export async function sendInvitationEmail(
  to: string,
  link: string,
): Promise<'sent' | 'unconfigured' | 'failed'> {
  const key = process.env.MAILJET_API_KEY;
  const secret = process.env.MAILJET_SECRET_KEY;
  const from = process.env.MAILJET_FROM_EMAIL;
  if (!key || !secret || !from) return 'unconfigured';
  const message = invitationMessage(link);
  try {
    const response = await fetch('https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`,
      },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: from, Name: 'OurLore' },
            To: [{ Email: to }],
            Subject: message.subject,
            TextPart: message.text,
            HTMLPart: message.html,
          },
        ],
      }),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });
    if (!response.ok) return 'failed';
    const result = (await response.json()) as {
      Messages?: { Status?: string }[];
    };
    return result.Messages?.[0]?.Status === 'success' ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
