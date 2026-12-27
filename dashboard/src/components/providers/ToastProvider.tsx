'use client';

import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

const ToastContext = createContext<any>({
  toast: () => {},
  show: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState<any[]>([]);

  const addToast = useCallback((args, typeFallback = 'info') => {
    let title = '';
    let description = '';
    let type = typeFallback;
    let duration = 3000;

    if (typeof args === 'string') {
      title = args;
      type = typeFallback;
    } else if (typeof args === 'object' && args !== null) {
      title = args.title || (args.description ? '' : 'Bildirim');
      description = args.description || '';
      type = args.type || typeFallback;
      duration = args.duration ?? 3000;
    }

    const id = Math.random().toString(36).substr(2, 9);
    const newToast = { id, title, description, type };
    
    setToasts((prev) => [...prev, newToast]);

    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const contextValue = useMemo(() => {
    const fn = (args, type) => addToast(args, type);
    fn.show = (msg, type = 'info') => addToast(msg, type);
    fn.success = (msg) => addToast(msg, 'success');
    fn.error = (msg) => addToast(msg, 'error');
    fn.info = (msg) => addToast(msg, 'info');

    return {
      toast: fn,
      show: fn.show,
      success: fn.success,
      error: fn.error,
      info: fn.info,
    };
  }, [addToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div className="fixed bottom-0 right-0 z-50 m-6 flex flex-col gap-2 w-full max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex w-full items-start gap-3 rounded-xl border p-4 shadow-2xl backdrop-blur-xl transition-all duration-300 animate-fadeIn',
              t.type === 'success' && 'border-emerald-500/30 bg-emerald-950/80 text-emerald-300 shadow-emerald-950/50',
              t.type === 'error' && 'border-rose-500/30 bg-rose-950/80 text-rose-300 shadow-rose-950/50',
              t.type === 'info' && 'border-blue-500/30 bg-blue-950/80 text-blue-300 shadow-blue-950/50'
            )}
          >
            <div className="shrink-0 mt-0.5">
              {t.type === 'success' && <CheckCircle className="h-5 w-5 text-emerald-400" />}
              {t.type === 'error' && <AlertCircle className="h-5 w-5 text-rose-400" />}
              {t.type === 'info' && <Info className="h-5 w-5 text-blue-400" />}
            </div>
            <div className="flex-1 min-w-0 space-y-0.5">
              {t.title && <h3 className="text-xs font-bold leading-tight text-white">{t.title}</h3>}
              {t.description && <p className="text-xs text-gray-300">{t.description}</p>}
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="shrink-0 rounded-md p-1 text-gray-400 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx;
}
