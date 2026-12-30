import 'server-only';
import { invitationMessage } from './invitation-template';
import { formatEmailSender } from './email-sender';

export async function sendInvitationEmail(
  to: string,
  link: string,
): Promise<'sent' | 'unconfigured' | 'failed'> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!key || !from) return 'unconfigured';
  const sender = formatEmailSender(from);
  const message = invitationMessage(link);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        from: sender,
        to: [to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });
    if (!response.ok) {
      console.error('Resend invitation request failed', response.status);
      return 'failed';
    }
    const result = (await response.json()) as { id?: string };
    return result.id ? 'sent' : 'failed';
  } catch (error) {
    console.error('Resend invitation request failed', error instanceof Error ? error.name : 'unknown');
    return 'failed';
  }
}
