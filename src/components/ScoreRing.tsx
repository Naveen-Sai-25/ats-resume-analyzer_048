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
    ring: '#2563eb',
    label: 'text-brand-700 dark:text-brand-400',
  },
  emerald: {
    ring: '#059669',
    label: 'text-emerald-700 dark:text-emerald-400',
  },
};

export function getBandBadgeClass(color: string): string {
  switch (color) {
    case 'emerald':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'teal':
      return 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800';
    case 'indigo':
      return 'bg-brand-50 text-brand-800 border-brand-200 dark:bg-brand-950/50 dark:text-brand-300 dark:border-brand-800';
    case 'amber':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
    default:
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800';
  }
}

export function ScoreRing({ score, title, subtitle, band, accent = 'indigo', footerNote }: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const style = ACCENT_CLASSES[accent];

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        {/* Clean flat ring with thinner stroke */}
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-28 w-28 -rotate-90" viewBox="0 0 124 124" aria-hidden="true">
            <circle
              cx="62"
              cy="62"
              r={radius}
              strokeWidth="8"
              className="fill-none stroke-slate-200 dark:stroke-slate-800"
            />
            <circle
              cx="62"
              cy="62"
              r={radius}
              strokeWidth="8"
              strokeLinecap="round"
              stroke={style.ring}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              className="fill-none transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {clamped}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">of 100</span>
          </div>
        </div>

        {/* Calm typography */}
        <div className="flex-1 text-center sm:text-left">
          <p className={`text-xs font-semibold uppercase tracking-wider ${style.label}`}>
            {title}
          </p>
          {subtitle && (
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">{subtitle}</p>
          )}
          <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
            <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium ${getBandBadgeClass(band.color)}`}>
              {band.label}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {band.description}
          </p>
          {footerNote && (
            <p className="mt-1.5 text-[11px] text-slate-500">{footerNote}</p>
          )}
        </div>
      </div>
    </div>
  );
}
