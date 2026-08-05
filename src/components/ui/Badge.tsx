'use client';

import { cn } from '@/src/lib/utils';

interface BadgeProps {
  className?: string;
  children: React.ReactNode;
}

export function Badge({ className, children }: BadgeProps) {
  return (
    <span className={cn('px-2 py-1 rounded-full text-xs font-medium', className)}>
      {children}
    </span>
  );
}
