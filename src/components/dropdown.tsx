'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export function Dropdown({ name, label, options, defaultValue = '' }: { name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); }; document.addEventListener('pointerdown', close); return () => document.removeEventListener('pointerdown', close); }, []);
  const selected = options.find(option => option.value === value)?.label ?? options[0]?.label ?? '';
  return <div className="relative font-sans text-sm" ref={root}><span className="mb-2 block" id={`${name}-label`}>{label}</span><input type="hidden" name={name} value={value}/><button type="button" className="field flex items-center justify-between gap-3 text-left" aria-labelledby={`${name}-label`} aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen(x => !x)} onKeyDown={event => { if (event.key === 'Escape') setOpen(false); if (event.key === 'ArrowDown' && !open) { event.preventDefault(); setOpen(true); } }}>{selected}<ChevronDown size={17} className="text-[var(--accent)]" aria-hidden="true"/></button>{open && <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-auto rounded-md border border-[var(--line)] bg-white p-1 shadow-lg" role="listbox" aria-labelledby={`${name}-label`}>{options.map(option => <button key={option.value} role="option" aria-selected={value === option.value} type="button" className="flex w-full items-center justify-between rounded px-3 py-2 text-left hover:bg-[#f3e8dc] focus-visible:bg-[#f3e8dc]" onClick={() => { setValue(option.value); setOpen(false); root.current?.querySelector<HTMLButtonElement>('[aria-haspopup]')?.focus(); }}>{option.label}{value === option.value && <Check size={16} className="text-[var(--accent)]" aria-hidden="true"/>}</button>)}</div>}</div>;
}
