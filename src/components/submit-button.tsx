'use client';
import { useFormStatus } from 'react-dom';
export function SubmitButton({
  children,
  pendingLabel = 'Please wait…',
  className = 'button',
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? (
        <>
          <span
            className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
            aria-hidden="true"
          />{' '}
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
