import React from 'react';

interface LoadingMotionProps {
  className?: string;
}

const regularWaveBars = ['h-2', 'h-3', 'h-4', 'h-5', 'h-4', 'h-3', 'h-2'];
const compactWaveBars = ['h-1.5', 'h-2', 'h-2.5', 'h-3.5', 'h-2.5', 'h-2', 'h-1.5'];

export function BreathingDots({ className = '' }: LoadingMotionProps) {
  return (
    <span
      aria-hidden="true"
      data-loading-motion="breathing-dots"
      className={`flex h-9 min-w-20 items-center justify-center gap-1.5 rounded-full bg-slate-50 ring-1 ring-inset ring-slate-100 ${className}`}
    >
      <span className="sw-loading-dot h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
      <span className="sw-loading-dot h-1.5 w-1.5 rounded-full bg-[#06B6D4]" />
      <span className="sw-loading-dot h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
      <span className="sw-loading-dot h-1.5 w-1.5 rounded-full bg-[#10B981]" />
    </span>
  );
}

export function ConnectionWave({ className = '', compact = false }: LoadingMotionProps & { compact?: boolean }) {
  const bars = compact ? compactWaveBars : regularWaveBars;

  return (
    <span
      aria-hidden="true"
      data-loading-motion="connection-wave"
      className={`sw-loading-wave flex items-center justify-center ${compact ? 'h-8 w-[72px] gap-1' : 'h-10 w-40 gap-2'} ${className}`}
    >
      <span className={`sw-loading-wave-wing sw-loading-wave-wing-left h-px flex-none ${compact ? 'w-2' : 'w-8'}`} />
      <span className={`relative flex flex-none items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-white to-blue-50/80 ring-1 ring-inset ring-blue-100/80 shadow-[0_6px_18px_rgba(37,99,235,0.08)] ${compact ? 'h-7 min-w-12 gap-0.5' : 'h-9 min-w-20 gap-[3px]'}`}>
        {bars.map((height, index) => (
          <span key={`${height}-${index}`} className={`sw-loading-wave-bar rounded-full bg-[var(--sw-brand)] ${compact ? 'w-px' : 'w-0.5'} ${height}`} />
        ))}
      </span>
      <span className={`sw-loading-wave-wing sw-loading-wave-wing-right h-px flex-none ${compact ? 'w-2' : 'w-8'}`} />
    </span>
  );
}

export function HomeAuthSkeleton({ className = '' }: LoadingMotionProps) {
  return (
    <span
      aria-hidden="true"
      data-loading-motion="home-auth-skeleton"
      className={`flex w-full items-center justify-between ${className}`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="sw-home-auth-skeleton-piece sw-home-auth-skeleton-avatar h-8 w-8 flex-none rounded-full bg-blue-100" />
        <span className="flex min-w-0 flex-col gap-2">
          <span className="sw-home-auth-skeleton-piece sw-home-auth-skeleton-primary h-2.5 w-24 rounded-full bg-blue-100" />
          <span className="sw-home-auth-skeleton-piece sw-home-auth-skeleton-secondary h-2 w-36 max-w-[42vw] rounded-full bg-slate-100" />
        </span>
      </span>
      <span className="sw-home-auth-skeleton-piece sw-home-auth-skeleton-action ml-3 h-7 w-14 flex-none rounded-full bg-blue-50" />
    </span>
  );
}
