import React, { ReactNode } from 'react';

export interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'active' | 'accent' | 'aurora' | 'outline' | 'subtle';
  size?: 'sm' | 'md';
  className?: string;
  icon?: ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  icon,
}) => {
  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 gap-1 font-medium',
    md: 'text-xs px-2.5 py-1 gap-1.5 font-medium',
  };

  const variantStyles = {
    default: 'bg-emerald-100/80 text-emerald-900 border border-emerald-300/70',
    active: 'bg-gradient-to-r from-emerald-700 to-teal-600 text-white border border-emerald-700 shadow-sm',
    accent: 'bg-teal-100/80 text-teal-900 border border-teal-300/70',
    aurora: 'bg-lime-100/90 text-emerald-950 border border-lime-400/70',
    outline: 'bg-white/70 text-nocturne border border-emerald-400/70',
    subtle: 'bg-starlight text-wisteria border border-emerald-300/70',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full leading-none whitespace-nowrap transition-colors ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};
