import { type ButtonHTMLAttributes, forwardRef } from 'react';
import { clsx } from 'clsx';

type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-[#2563EB] text-white shadow-[0_4px_0_rgba(30,64,175,0.28),0_14px_28px_rgba(37,99,235,0.2)] hover:bg-[#3B82F6] hover:-translate-y-0.5',
  secondary: 'bg-[#16A34A] text-white shadow-[0_4px_0_rgba(21,128,61,0.28),0_14px_28px_rgba(22,163,74,0.2)] hover:bg-[#22C55E] hover:-translate-y-0.5',
  accent: 'bg-[#FBBF24] text-[#422006] shadow-[0_4px_0_rgba(180,83,9,0.22),0_14px_28px_rgba(245,158,11,0.18)] hover:bg-[#FCD34D] hover:-translate-y-0.5',
  ghost: 'bg-white/70 text-[#2563EB] ring-1 ring-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]',
};

const sizeClasses = {
  md: 'h-touch px-kid-sm text-kid-base',
  lg: 'h-14 px-kid-md text-kid-lg',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={clsx(
          'font-heading font-bold rounded-kid-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--focus-ring)] active:translate-y-1 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 no-select',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
