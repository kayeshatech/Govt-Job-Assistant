import React, { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: 'default' | 'elevated' | 'ghost' | 'interactive';
  className?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  className = '',
  ...props
}) => {
  const baseStyles = 'rounded-xl transition-all duration-200';

  const variantStyles = {
    default: 'bg-white/90 backdrop-blur-sm border border-opaline/80 shadow-sm',
    elevated: 'bg-white/95 backdrop-blur-sm border border-emerald-200 shadow-card hover:shadow-elevated',
    ghost: 'bg-transparent border border-opaline/50',
    interactive:
      'bg-white/90 backdrop-blur-sm border border-emerald-200/80 shadow-sm hover:border-emerald-500/70 hover:shadow-card cursor-pointer',
  };

  return (
    <div className={`${baseStyles} ${variantStyles[variant]} ${className}`} {...props}>
      {children}
    </div>
  );
};
