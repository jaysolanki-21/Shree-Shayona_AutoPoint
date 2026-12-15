import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-wide',
  {
    variants: {
      variant: {
        neutral: 'bg-canvas text-ink border border-border',
        dark: 'bg-charcoal text-white',
        accent: 'bg-accent text-white',
        available: 'bg-status-available/10 text-status-available border border-status-available/25',
        reserved: 'bg-status-reserved/10 text-status-reserved border border-status-reserved/25',
        sold: 'bg-status-sold/15 text-status-sold border border-status-sold/25',
        warning: 'bg-status-warning/15 text-[#B45309] border border-status-warning/30',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
