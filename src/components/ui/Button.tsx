import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'command';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-blue-600 text-white hover:bg-blue-500 active:bg-blue-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]',
  secondary:
    'bg-zinc-100 dark:bg-white/[0.06] text-zinc-900 dark:text-[#ECEEF2] hover:bg-zinc-200/80 dark:hover:bg-white/[0.1] border border-zinc-200/80 dark:border-white/[0.07]',
  command:
    'bg-white dark:bg-[#151821] text-zinc-900 dark:text-[#ECEEF2] border border-zinc-200 dark:border-blue-500/25 hover:border-blue-500/50 dark:hover:bg-[#191D28] shadow-[0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.06)]',
  ghost:
    'bg-transparent text-zinc-600 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.05]',
  danger:
    'bg-rose-600 text-white hover:bg-rose-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-[13px] gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center font-medium rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {children}
    </button>
  );
}
