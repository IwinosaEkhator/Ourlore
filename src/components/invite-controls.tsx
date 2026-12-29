'use client';
import { useActionState, useEffect, useState } from 'react';
import { useToast } from '@/components/toast';
import {
  inviteFriend,
  resendInvitation,
  type InviteResult,
} from '@/features/invitations/actions';
const initial: InviteResult = { message: '' };
export function InviteForm() {
  const [state, action, pending] = useActionState(inviteFriend, initial);
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  useEffect(() => {
    if (state.message)
      toast(state.message, state.tone ?? (state.link ? 'success' : 'error'));
  }, [state, toast]);
  return (
    <section className="paper-card p-6 sm:p-8">
      <h2 className="text-3xl">Invite a friend</h2>
      <p className="muted mt-2 font-sans text-sm">
        We’ll email the private link when delivery is configured. You can also
        copy it for WhatsApp. It expires in seven days.
      </p>
      <form action={action} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="friend-email">
          Friend’s email
        </label>
        <input
          id="friend-email"
          className="field flex-1"
          type="email"
          name="email"
          placeholder="friend@example.com"
          required
        />
        <button className="button" disabled={pending} aria-busy={pending}>
          {pending ? (
            <>
              <span
                className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                aria-hidden="true"
              />{' '}
              Sending invitation…
            </>
          ) : (
            'Invite friend'
          )}
        </button>
      </form>
      {state.message && (
        <p role="status" className="mt-4 font-sans text-sm">
          {state.message}
        </p>
      )}
      {state.link && (
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            aria-label="Invitation link"
            className="field min-w-0 flex-1"
            value={state.link}
            readOnly
          />
          <button
            className="button button-outline"
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(state.link!);
              setCopied(true);
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      )}
    </section>
  );
}
export function ResendForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(resendInvitation, initial);
  const toast = useToast();
  useEffect(() => {
    if (state.message)
      toast(state.message, state.tone ?? (state.link ? 'success' : 'error'));
  }, [state, toast]);
  return (
    <div>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <button className="underline underline-offset-4" disabled={pending}>
          {pending ? (
            <>
              <span
                className="inline-block size-3 animate-spin rounded-full border-2 border-current border-r-transparent"
                aria-hidden="true"
              />{' '}
              Sending…
            </>
          ) : (
            'Resend / new link'
          )}
        </button>
      </form>
      {state.message && (
        <p role="status" className="mt-2 max-w-xs text-xs">
          {state.message}
        </p>
      )}
      {state.link && (
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            aria-label="Replacement link"
            className="field min-w-0 flex-1 text-xs"
            readOnly
            value={state.link}
          />
          <button
            type="button"
            className="underline"
            onClick={() => navigator.clipboard.writeText(state.link!)}
          >
            Copy
          </button>
        </div>
      )}
    </div>
  );
}
