import { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

const Toggle = forwardRef<any, any>(({ className, checked, onChange, disabled, ...props }, ref) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'peer relative inline-flex h-[24px] w-[44px] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-teal-600' : 'bg-white/[0.10] hover:bg-white/[0.15]',
        className
      )}
      ref={ref}
      {...props}
    >
      <span
        className={cn(
          'pointer-events-none flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white shadow ring-0 transition-transform duration-200',
          checked ? 'translate-x-[21px]' : 'translate-x-0.5'
        )}
      >
        {checked && <Check className="h-3 w-3 text-teal-700" />}
      </span>
    </button>
  );
});
Toggle.displayName = 'Toggle';

export { Toggle };
