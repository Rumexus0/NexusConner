import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

const Input = forwardRef<any, any>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-violet-500/40 focus:bg-white/[0.04] focus:ring-4 focus:ring-violet-500/10 disabled:cursor-not-allowed disabled:opacity-50 transition-all duration-300',
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export { Input };
