import { type HTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';

export const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={clsx('surface-card bg-white/95 rounded-kid-lg p-kid-sm backdrop-blur-sm', className)}
      {...props}
    >
      {children}
    </div>
  )
);
Card.displayName = 'Card';
