import { cn } from '@/lib/utils';
import { forwardRef } from 'react';

function SpinnerIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="animate-spin" {...props}>
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}

const Button = forwardRef<any, any>(({ 
  className, 
  variant = 'default', 
  size = 'default', 
  isLoading = false,
  disabled,
  children,
  ...props 
}, ref) => {
  const variants = {
    default: 'bg-teal-700 hover:bg-teal-600 text-white border border-teal-600/80 active:translate-y-[1px]',
    destructive: 'bg-red-600 hover:bg-red-700 text-white border border-red-700 active:translate-y-[1px]',
    danger: 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 active:translate-y-[1px]',
    outline: 'border border-white/[0.12] bg-transparent hover:bg-white/[0.05] text-slate-200 hover:text-white active:translate-y-[1px]',
    secondary: 'bg-[#1a222d] hover:bg-[#222c3a] text-slate-200 border border-white/[0.08] active:translate-y-[1px]',
    ghost: 'hover:bg-white/[0.06] text-slate-400 hover:text-slate-100 active:translate-y-[1px]',
    link: 'text-teal-300 hover:underline',
    discord: 'btn-tactile-discord',
  };

  const sizes = {
    default: 'h-9 px-4 py-2 text-xs font-semibold rounded-md',
    sm: 'h-8 rounded-md px-3 text-xs font-medium',
    lg: 'h-10 rounded-md px-5 text-xs font-semibold',
    icon: 'h-8 w-8 rounded-md',
  };

  return (
    <button
      ref={ref}
      disabled={isLoading || disabled}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 disabled:pointer-events-none disabled:opacity-40 cursor-pointer',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {isLoading && <SpinnerIcon className="mr-2 h-3.5 w-3.5 text-current" />}
      {children}
    </button>
  );
});

Button.displayName = 'Button';

export { Button };

