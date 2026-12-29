'use client';
import { useEffect, useRef, useState } from 'react';
export function MediaFormGuard() {
  const marker = useRef<HTMLDivElement>(null);
  const [previews, setPreviews] = useState<Record<string,string>>({});
  useEffect(() => {
    const form = marker.current?.closest('form');
    if (!form) return;
    let dirty = false;
    let submitting = false;
    const change = (event: Event) => {
      dirty = true;
      const input = event.target;
      if (input instanceof HTMLInputElement && input.type === 'file' && input.files?.[0]) {
        const url = URL.createObjectURL(input.files[0]);
        setPreviews(current => {
          if (current[input.name]) URL.revokeObjectURL(current[input.name]);
          return {...current,[input.name]:url};
        });
      }
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty && !submitting) { event.preventDefault(); event.returnValue = ''; }
    };
    const submit = (event: Event) => {
      const removals = [...form.querySelectorAll<HTMLInputElement>('input[type=checkbox][name^=remove_]')].filter(input=>input.checked);
      if (removals.length && !window.confirm('Remove the selected images?')) { event.preventDefault(); return; }
      submitting = true;
    };
    form.addEventListener('change',change);
    form.addEventListener('input',change);
    form.addEventListener('submit',submit);
    window.addEventListener('beforeunload',beforeUnload);
    return () => { form.removeEventListener('change',change); form.removeEventListener('input',change); form.removeEventListener('submit',submit); window.removeEventListener('beforeunload',beforeUnload); };
  },[]);
  return <div ref={marker} className="flex flex-wrap gap-3">{Object.entries(previews).map(([name,url])=><div key={name} className="font-sans text-xs"><p>New {name} preview</p><img className="mt-2 h-24 w-24 rounded object-cover" src={url} alt={`Preview of ${name}`}/></div>)}</div>;
}
