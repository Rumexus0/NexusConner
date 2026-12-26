import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

const Toggle = forwardRef(({ className, checked, onChange, disabled, ...props }, ref) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'peer relative inline-flex h-[26px] w-[46px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-violet-600 shadow-[0_0_15px_rgba(124,58,237,0.4)]' : 'bg-white/[0.08] hover:bg-white/[0.12]',
        className
      )}
      ref={ref}
      {...props}
    >
      <span
        className={cn(
          'pointer-events-none flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-lg ring-0 transition-transform duration-300',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5'
        )}
      >
        {checked && <Check className="h-3.5 w-3.5 text-violet-600 transition-opacity duration-300" />}
      </span>
    </button>
  );
});
Toggle.displayName = 'Toggle';

export { Toggle };
