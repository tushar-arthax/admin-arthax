/**
 * Labels, colours and number formats for the Usage & Costs screens.
 *
 * COLOUR FOLLOWS MEANING, EVERYWHERE ON THESE PAGES
 * Two fixed sets, each validated (dataviz validate_palette.js, dark mode,
 * against the card surface #171717, all pairs): every check passes.
 *
 *   Money     paid to you = blue · AI & speech cost = orange · usage charged = aqua
 *   Category  AI = violet · transcription = magenta · storage = yellow
 *
 * A colour never changes meaning between charts, and the status colours
 * (green/amber/red pills) are never used for a series.
 */
import type { Tone } from '@/components/admin/StatusPill';
import type { UsageCategory, UsageDays } from '@/services/api';

export const MONEY_COLOR = {
  revenue: '#338ced',
  cost: '#e76624',
  charged: '#00a888',
} as const;

export const MONEY_LABEL = {
  revenue: 'Paid to you',
  cost: 'AI & speech cost',
  charged: 'Usage charged',
} as const;

export const CATEGORY_COLOR: Record<UsageCategory | 'other', string> = {
  ai: '#9887ef',
  transcription: '#e24d8b',
  storage: '#d28e05',
  other: '#71717a',
};

export const CATEGORY_LABEL: Record<UsageCategory | 'other', string> = {
  ai: 'AI',
  transcription: 'Transcription',
  storage: 'Storage',
  other: 'Other',
};

export const CATEGORIES: UsageCategory[] = ['ai', 'transcription', 'storage'];

/** Chart chrome: one shade off the card surface, solid hairlines. */
export const CHART = {
  grid: 'hsl(0 0% 100% / 0.06)',
  axis: '#71717a',
  surface: '#171717',
  cursor: 'hsl(0 0% 100% / 0.14)',
} as const;

const FEATURE_LABEL: Record<string, string> = {
  call_analysis: 'Call analysis',
  signal_extraction: 'Signal extraction',
  rep_coaching: 'Rep coaching',
  chatbot: 'Ask Artha (chat)',
  transcription: 'Call transcription',
  storage: 'File storage',
  brain_learning: 'Brain learning',
  demographics_tidy: 'Demographics tidy-up',
  ai: 'AI (other)',
  other: 'Other',
};

export function featureLabel(feature?: string | null): string {
  if (!feature) return 'Other';
  return FEATURE_LABEL[feature] ?? feature.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

export const PLAN_STATE: Record<string, { label: string; tone: Tone }> = {
  trial: { label: 'Trial', tone: 'info' },
  active: { label: 'Paid plan', tone: 'success' },
  grace: { label: 'Grace period', tone: 'warning' },
  read_only: { label: 'Read-only', tone: 'warning' },
  suspended: { label: 'Locked', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  none: { label: 'No plan', tone: 'neutral' },
};

export const planState = (state?: string | null) => PLAN_STATE[state ?? 'none'] ?? PLAN_STATE.none;

export const RANGES: { label: string; days: UsageDays }[] = [
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
];

// ─── Numbers ──────────────────────────────────────────────────────────────

export function inr(v?: number | null, digits = 2): string {
  const n = Number(v ?? 0);
  // Whole rupees stay whole; paise always show two places (₹1,619.10, not ₹1,619.1).
  const min = digits > 0 && Math.round(n * 100) % 100 !== 0 ? Math.min(2, digits) : 0;
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: Math.max(digits, min), minimumFractionDigits: min })}`;
}

/** ₹1.2K, ₹3.4L — for axes and tight cells. */
export function inrCompact(v?: number | null): string {
  const n = Number(v ?? 0);
  if (Math.abs(n) < 1000) return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: n < 10 ? 2 : 0 })}`;
  return `₹${new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n)}`;
}

export function credits(v?: number | null): string {
  const n = Number(v ?? 0);
  return n.toLocaleString('en-IN', { maximumFractionDigits: n < 10 ? 2 : 0 });
}

export function creditsCompact(v?: number | null): string {
  const n = Number(v ?? 0);
  if (Math.abs(n) < 1000) return credits(n);
  return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** "12 Dec" from a bare YYYY-MM-DD, read as a local calendar day. */
export function shortDay(ymd: string): string {
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00`);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function longDay(ymd: string): string {
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00`);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function prettyDate(v?: string | null): string {
  if (!v) return '—';
  const d = new Date(v.length === 10 ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Whole days from today (local) to a naive IST timestamp's date. */
export function daysUntil(v?: string | null): number | null {
  if (!v) return null;
  const end = new Date(`${v.slice(0, 10)}T00:00:00`).getTime();
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  return Math.round((end - today) / 86_400_000);
}

/** Running totals, for "money in vs AI cost so far" lines. */
export function cumulative<T extends Record<string, unknown>>(rows: T[], keys: (keyof T)[]): T[] {
  const sums = Object.fromEntries(keys.map((k) => [k, 0])) as Record<keyof T, number>;
  return rows.map((r) => {
    const out = { ...r };
    for (const k of keys) {
      sums[k] = Math.round((sums[k] + Number(r[k] ?? 0)) * 100) / 100;
      (out as Record<keyof T, unknown>)[k] = sums[k];
    }
    return out;
  });
}
