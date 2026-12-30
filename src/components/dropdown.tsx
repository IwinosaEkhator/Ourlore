'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

type Option = { value: string; label: string };
export function Dropdown({ name, label, options, defaultValue = '' }: { name: string; label: string; options: Option[]; defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const optionButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const listId = useId();
  const selected = options.find(option => option.value === value)?.label ?? options[0]?.label ?? '';

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function focusOption(index: number) {
    optionButtons.current[(index + options.length) % options.length]?.focus();
  }
  function choose(option: Option) {
    setValue(option.value);
    setOpen(false);
    trigger.current?.focus();
  }

  return <div className="relative min-w-0 font-sans text-sm" ref={root}>
    <span className="mb-2 block font-medium" id={`${listId}-label`}>{label}</span>
    <input type="hidden" name={name} value={value}/>
    <button ref={trigger} type="button" className="picker-trigger" aria-labelledby={`${listId}-label ${listId}-value`} aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? listId : undefined} onClick={() => setOpen(wasOpen => !wasOpen)} onKeyDown={event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => focusOption(event.key === 'ArrowDown' ? Math.max(0, options.findIndex(option => option.value === value)) : options.length - 1));
      }
    }}><span id={`${listId}-value`} className="truncate">{selected}</span><ChevronDown size={18} className={`shrink-0 text-[var(--accent)] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true"/></button>
    {open && <div id={listId} className="picker-popover left-0 right-0 max-h-64 overflow-auto p-1.5" role="listbox" aria-labelledby={`${listId}-label`} onKeyDown={event => {
      const index = optionButtons.current.findIndex(button => button === document.activeElement);
      if (event.key === 'ArrowDown') { event.preventDefault(); focusOption(index + 1); }
      if (event.key === 'ArrowUp') { event.preventDefault(); focusOption(index - 1); }
      if (event.key === 'Home') { event.preventDefault(); focusOption(0); }
      if (event.key === 'End') { event.preventDefault(); focusOption(options.length - 1); }
    }}>
      {options.map((option, index) => <button key={option.value} ref={node => { optionButtons.current[index] = node; }} role="option" aria-selected={value === option.value} type="button" className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-3 text-left hover:bg-[#f2e7d8] focus-visible:bg-[#f2e7d8] ${value === option.value ? 'bg-[#f6eee4] font-semibold' : ''}`} onClick={() => choose(option)}>{option.label}{value === option.value && <Check size={16} className="shrink-0 text-[var(--accent)]" aria-hidden="true"/>}</button>)}
    </div>}
  </div>;
}
