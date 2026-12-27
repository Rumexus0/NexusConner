import { cn } from '@/lib/utils';

export function Badge({ children, variant = 'default', className, ...props }: any) {
  const variants = {
    default: 'bg-violet-500/10 text-violet-400 border border-violet-500/20',
    success: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
    error: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
    warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
    info: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
    neutral: 'bg-white/[0.04] text-gray-300 border border-white/[0.08]',
    discord: 'bg-[#5865F2]/10 text-[#5865F2] border border-[#5865F2]/20',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
