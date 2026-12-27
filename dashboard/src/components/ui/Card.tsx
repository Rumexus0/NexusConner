import { cn } from '@/lib/utils';
import { forwardRef } from 'react';

const Card = forwardRef<any, any>(({ className, glass, interactive, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-xl border border-white/[0.07] bg-[#141a23] text-[#e8edf4]',
      glass && 'bg-[#141a23]/95 border-white/[0.09]',
      interactive && 'transition-colors duration-150 hover:border-teal-400/25 hover:bg-[#18202b]',
      className
    )}
    {...props}
  />
));
Card.displayName = 'Card';

const CardHeader = forwardRef<any, any>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col space-y-1.5 p-5 pb-3', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = forwardRef<any, any>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn('font-semibold leading-snug tracking-tight text-slate-100', className)}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

const CardDescription = forwardRef<any, any>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn('text-[13px] text-slate-400', className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';

const CardContent = forwardRef<any, any>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-5 pt-0', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = forwardRef<any, any>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center p-5 pt-0', className)}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
