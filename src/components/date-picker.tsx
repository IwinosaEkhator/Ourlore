'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

type Props = { name: string; label: string; defaultValue?: string; withTime?: boolean };
const pad = (value: number) => String(value).padStart(2, '0');

export function DatePicker({ name, label, defaultValue = '', withTime = false }: Props) {
  const [value, setValue] = useState(defaultValue);
  const [clock, setClock] = useState(defaultValue.slice(11, 16) || '12:00');
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const date = defaultValue ? new Date(`${defaultValue.slice(0, 10)}T12:00:00`) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const calendarId = useId();
  const selected = value.slice(0, 10);
  const time = clock;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const dateLabel = selected
    ? new Date(`${selected}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'Choose a date';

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

  function choose(day: number) {
    const date = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-${pad(day)}`;
    setValue(withTime ? `${date}T${time}` : date);
    if (!withTime) setOpen(false);
  }

  return <div className="relative min-w-0 font-sans text-sm" ref={root}>
    <span className="mb-2 block font-medium" id={`${calendarId}-label`}>{label}</span>
    <button ref={trigger} type="button" className="picker-trigger" aria-labelledby={`${calendarId}-label ${calendarId}-value`} aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? calendarId : undefined} onClick={() => setOpen(wasOpen => !wasOpen)}>
      <span id={`${calendarId}-value`} className={selected ? 'truncate' : 'muted truncate'}>{dateLabel}{withTime && selected ? ` · ${time}` : ''}</span>
      <CalendarDays size={18} className="shrink-0 text-[var(--accent)]" aria-hidden="true"/>
    </button>
    <input type="hidden" name={name} value={value}/>
    {open && <div id={calendarId} className="picker-popover left-0 w-[min(350px,calc(100vw-3rem))] p-4" role="dialog" aria-label={`${label} calendar`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <button type="button" className="picker-icon-button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18}/></button>
        <div className="flex min-w-0 items-center gap-2"><strong className="whitespace-nowrap font-medium">{month.toLocaleDateString('en-NG', { month: 'long' })}</strong><input type="number" className="w-19 rounded-md border border-[var(--line)] bg-white px-2 py-1 text-center text-sm tabular-nums" aria-label="Calendar year" min="1900" max="2100" value={month.getFullYear()} onChange={event => { const year = Number(event.target.value); if (year >= 1900 && year <= 2100) setMonth(new Date(year, month.getMonth(), 1)); }}/></div>
        <button type="button" className="picker-icon-button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18}/></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs" aria-label={month.toLocaleDateString('en-NG', { month: 'long', year: 'numeric' })}>
        {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(day => <span key={day} className="muted py-2 text-[10px] font-medium">{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`}/>)}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1;
          const key = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-${pad(day)}`;
          return <button key={day} type="button" className={`min-h-9 rounded-md text-sm tabular-nums hover:bg-[#ead8c8] ${selected === key ? 'bg-[var(--ink)] text-white hover:bg-[var(--accent)]' : ''}`} aria-label={new Date(`${key}T12:00:00`).toLocaleDateString('en-NG', { dateStyle: 'full' })} aria-pressed={selected === key} onClick={() => choose(day)}>{day}</button>;
        })}
      </div>
      {withTime && <label className="mt-4 block border-t border-[var(--line)] pt-4 text-xs font-medium">Time (WAT)<input className="field mt-2" type="time" value={time} onChange={event => { setClock(event.target.value); if (selected) setValue(`${selected}T${event.target.value}`); }}/></label>}
      <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 text-xs"><button type="button" className="underline underline-offset-4" onClick={() => { setValue(''); setClock('12:00'); setOpen(false); }}>Clear</button><button type="button" className="font-semibold text-[var(--accent)] underline underline-offset-4" onClick={() => { setOpen(false); trigger.current?.focus(); }}>Done</button></div>
    </div>}
  </div>;
}
