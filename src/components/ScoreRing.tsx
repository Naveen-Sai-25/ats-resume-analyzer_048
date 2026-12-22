import React from 'react';
import type { ScoreBand } from '@shared/types';

interface ScoreRingProps {
  score: number;
  title: string;
  subtitle?: string;
  band: ScoreBand;
  accent?: 'indigo' | 'emerald';
  footerNote?: string;
}

const ACCENT_CLASSES = {
  indigo: {
    ring: '#4f46e5',
    badge: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-950/60 dark:text-brand-300 dark:border-brand-800',
    glow: 'from-brand-500/10 to-indigo-500/5',
  },
  emerald: {
    ring: '#059669',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    glow: 'from-emerald-500/10 to-teal-500/5',
  },
};

export function getBandBadgeClass(color: string): string {
  switch (color) {
    case 'emerald':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'teal':
      return 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800';
    case 'indigo':
      return 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-950/50 dark:text-brand-300 dark:border-brand-800';
    case 'amber':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    default:
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800';
  }
}

export function ScoreRing({ score, title, subtitle, band, accent = 'indigo', footerNote }: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const style = ACCENT_CLASSES[accent];

  return (
    <div className={`card relative overflow-hidden bg-gradient-to-br ${style.glow} p-6`}>
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        {/* Ring */}
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
          <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
            <circle
              cx="70"
              cy="70"
              r={radius}
              strokeWidth="12"
              className="fill-none stroke-slate-200 dark:stroke-slate-800"
            />
            <circle
              cx="70"
              cy="70"
              r={radius}
              strokeWidth="12"
              strokeLinecap="round"
              stroke={style.ring}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="fill-none transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {clamped}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">/ 100</span>
          </div>
        </div>

        {/* Text */}
        <div className="flex-1 text-center sm:text-left">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            {title}
          </p>
          {subtitle && (
            <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-300">{subtitle}</p>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getBandBadgeClass(band.color)}`}>
              {band.label} ({band.range})
            </span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {band.description}
          </p>
          {footerNote && (
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-500">{footerNote}</p>
          )}
        </div>
      </div>
    </div>
  );
}
