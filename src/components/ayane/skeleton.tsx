import { cn } from 'cn';

/** For a first load only. Data that changes keeps the last answer on screen. */
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn('animate-pulse rounded-sm bg-surface-2 motion-reduce:animate-none', className)}
      {...props}
    />
  );
}

export { Skeleton };
