'use client';

import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

export function DatePicker({ name, label, defaultValue = '', withTime = false }: { name: string; label: string; defaultValue?: string; withTime?: boolean }) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => { const date = defaultValue ? new Date(`${defaultValue.slice(0, 10)}T12:00:00`) : new Date(); return new Date(date.getFullYear(), date.getMonth(), 1); });
  const selected = value.slice(0, 10);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const dateLabel = selected ? new Date(`${selected}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Choose a date';
  const time = value.slice(11, 16) || '12:00';
  function choose(day: number) {
    const date = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setValue(withTime ? `${date}T${time}` : date);
    if (!withTime) setOpen(false);
  }
  return <div className="relative font-sans text-sm"><span className="mb-2 block">{label}</span><button type="button" className="field flex items-center justify-between gap-3 text-left" aria-expanded={open} aria-label={`${label}: ${dateLabel}`} onClick={() => setOpen(x => !x)}><span className={selected ? '' : 'muted'}>{dateLabel}{withTime && selected ? ` · ${time}` : ''}</span><CalendarDays size={18} className="text-[var(--accent)]" aria-hidden="true"/></button><input type="hidden" name={name} value={value}/>
    {open && <div className="absolute left-0 top-full z-30 mt-2 w-[min(320px,90vw)] rounded-lg border border-[var(--line)] bg-[var(--cream)] p-4 shadow-xl" role="group" aria-label={`${label} calendar`}>
      <div className="mb-3 flex items-center justify-between gap-1"><button type="button" className="rounded p-2 hover:bg-[#eee1d2]" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18}/></button><strong>{month.toLocaleDateString('en-NG', { month: 'long' })}</strong><input type="number" className="w-18 rounded border border-[var(--line)] bg-white p-1 text-center" aria-label="Calendar year" min="1900" max="2100" value={month.getFullYear()} onChange={event => { const year = Number(event.target.value); if (year >= 1900 && year <= 2100) setMonth(new Date(year, month.getMonth(), 1)); }}/><button type="button" className="rounded p-2 hover:bg-[#eee1d2]" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18}/></button></div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs">{['S','M','T','W','T','F','S'].map((day, index) => <span key={index} className="muted py-2">{day}</span>)}{Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`}/>)}{Array.from({ length: days }, (_, index) => { const day = index + 1; const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; return <button key={day} type="button" className={`rounded py-2 hover:bg-[#ead8c8] ${selected === key ? 'bg-[var(--ink)] text-white hover:text-[var(--ink)]' : ''}`} aria-label={new Date(`${key}T12:00:00`).toLocaleDateString('en-NG', { dateStyle: 'full' })} aria-pressed={selected === key} onClick={() => choose(day)}>{day}</button>; })}</div>
      {withTime && <label className="mt-4 block border-t border-[var(--line)] pt-3">Time (WAT)<input className="field mt-2" type="time" value={time} onChange={event => { const date = selected || `${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-01`; setValue(`${date}T${event.target.value}`); }}/></label>}
      <div className="mt-3 flex justify-between"><button type="button" className="text-xs underline" onClick={() => { setValue(''); setOpen(false); }}>Clear</button><button type="button" className="text-xs font-semibold text-[var(--accent)] underline" onClick={() => setOpen(false)}>Done</button></div>
    </div>}
  </div>;
}
