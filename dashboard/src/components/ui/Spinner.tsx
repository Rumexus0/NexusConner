import { cn } from '@/lib/utils';

export function Spinner({ size = 'default', className = '', ...props }: any) {
  const sizes = {
    sm: 'h-4 w-4',
    default: 'h-6 w-6',
    lg: 'h-8 w-8',
    xl: 'h-10 w-10',
  };

  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2.5" 
      strokeLinecap="round" 
      className={cn('animate-spin text-indigo-500', sizes[size], className)}
      {...props}
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}

export function LoadingScreen({ text = 'Yükleniyor...' }) {
  return (
    <div className="flex min-h-[50vh] w-full flex-col items-center justify-center py-20">
      <Spinner size="lg" className="mb-3" />
      <p className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">{text}</p>
    </div>
  );
}

