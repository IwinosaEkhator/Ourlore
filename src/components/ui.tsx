'use client';
import { useState } from 'react';

export function Button({
  children,
  variant = 'solid',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'solid' | 'outline';
}) {
  return (
    <button
      className={`button ${variant === 'outline' ? 'button-outline' : ''}`}
      {...props}
    >
      {children}
    </button>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  return <div className="paper-card p-6">{children}</div>;
}
export function Field({
  label,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  id: string;
}) {
  return (
    <label htmlFor={id} className="block font-sans text-sm">
      {label}
      <input id={id} className="field mt-2" {...props} />
    </label>
  );
}
export function Dialog({
  title,
  children,
  open,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="paper-card w-full max-w-lg p-8"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex justify-between">
          <h2 className="text-3xl">{title}</h2>
          <button onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </section>
    </div>
  );
}
export function Notice({ message }: { message: string }) {
  return (
    <p
      role="status"
      className="border-l-4 border-[#a35d41] bg-white p-4 font-sans text-sm"
    >
      {message}
    </p>
  );
}
export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card>
      <p className="eyebrow">{title}</p>
      <p className="muted mt-3">{description}</p>
    </Card>
  );
}
export function DemoDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Dialog title="OurLore" open={open} onClose={() => setOpen(false)}>
        A place for the stories we share.
      </Dialog>
    </>
  );
}
