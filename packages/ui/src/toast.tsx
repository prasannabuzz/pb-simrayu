'use client';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

const Ctx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(Ctx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, set] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((m: string) => { set(m); clearTimeout(timer.current); timer.current = setTimeout(() => set(''), 4500); }, []);
  return <Ctx.Provider value={show}>{children}<div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-5 z-50 flex justify-center">{msg && <div className="rounded-full bg-pine px-5 py-3 text-center text-[15px] font-semibold text-white shadow-xl">{msg}</div>}</div></Ctx.Provider>;
}
