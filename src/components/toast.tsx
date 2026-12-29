'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useSearchParams } from 'next/navigation';

type Tone = 'success' | 'error';
type Toast = { id: number; message: string; tone: Tone };
const Context = createContext<(message: string, tone?: Tone) => void>(() => {});
export function useToast() {
  return useContext(Context);
}
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback(
    (message: string, tone: Tone = 'success') =>
      setToast({ id: Date.now(), message, tone }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <Context.Provider value={show}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-5 z-50 flex justify-center"
        aria-live="polite"
      >
        {toast && (
          <div
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex w-full max-w-md items-start gap-4 rounded-lg border px-5 py-4 font-sans text-sm shadow-xl ${toast.tone === 'error' ? 'border-[#ad654d] bg-[#fff6ef] text-[#703b29]' : 'border-[#637964] bg-[#203629] text-[#fffaf1]'}`}
          >
            <span className="flex-1">{toast.message}</span>
            <button
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
            >
              ×
            </button>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
export function QueryToast() {
  const params = useSearchParams();
  const show = useToast();
  const notice = params.get('notice');
  const error = params.get('error');
  useEffect(() => {
    if (error) show(error, 'error');
    else if (notice) show(notice);
  }, [error, notice, show]);
  return null;
}
