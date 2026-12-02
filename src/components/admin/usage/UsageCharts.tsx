/**
 * Chart pieces shared by the Usage & Costs screens.
 *
 * Thin marks (2px lines, 18px bars with 4px rounded tops, a 2px surface gap
 * between stacked segments), solid hairline grid, one y-axis per chart, a
 * crosshair tooltip on every chart, a legend whenever there are two or more
 * series, and a table view of the same numbers one click away.
 */
import { useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { BarChart3, Table2 } from 'lucide-react';

import type { UsageDays } from '@/services/api';
import { CHART, RANGES, longDay, shortDay } from '@/lib/usage';
import { cn } from '@/lib/utils';

// ─── Controls ─────────────────────────────────────────────────────────────

export function RangeToggle({ value, onChange }: { value: UsageDays; onChange: (d: UsageDays) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-surface-2/50 p-0.5" role="group" aria-label="Time range">
      {RANGES.map((r) => (
        <button
          key={r.days}
          onClick={() => onChange(r.days)}
          aria-pressed={value === r.days}
          className={cn(
            'rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
            value === r.days ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

export interface SeriesSpec {
  key: string;
  label: string;
  color: string;
}

export function Legend({ items }: { items: SeriesSpec[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {items.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
          <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

// ─── Tooltip ──────────────────────────────────────────────────────────────

interface TipEntry { dataKey: string | number; value: number; color?: string; fill?: string; stroke?: string }

function makeTooltip(series: SeriesSpec[], format: (v: number) => string, total?: { label: string }) {
  return function UsageTooltip({ active, payload, label }: { active?: boolean; payload?: TipEntry[]; label?: string }) {
    if (!active || !payload?.length || !label) return null;
    const byKey = new Map(payload.map((p) => [String(p.dataKey), p.value]));
    const sum = series.reduce((a, s) => a + Number(byKey.get(s.key) ?? 0), 0);
    return (
      <div className="panel min-w-[190px] px-3 py-2.5 text-xs shadow-lift">
        <p className="mb-1.5 font-semibold text-foreground">{longDay(label)}</p>
        {series.map((s) => (
          <p key={s.key} className="flex items-center gap-2 py-0.5 text-muted-foreground">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
            {s.label}
            <span className="ml-auto pl-4 font-semibold tabular text-foreground">{format(Number(byKey.get(s.key) ?? 0))}</span>
          </p>
        ))}
        {total && (
          <p className="mt-1 flex border-t border-border/50 pt-1.5 text-muted-foreground">
            {total.label}
            <span className="ml-auto pl-4 font-semibold tabular text-foreground">{format(sum)}</span>
          </p>
        )}
      </div>
    );
  };
}

// ─── Charts ───────────────────────────────────────────────────────────────

const axisProps = { stroke: CHART.axis, fontSize: 11, tickLine: false, axisLine: false } as const;

export function LinesChart({
  data, series, format, axisFormat, height = 280,
}: {
  data: Record<string, unknown>[];
  series: SeriesSpec[];
  format: (v: number) => string;
  axisFormat: (v: number) => string;
  height?: number;
}) {
  const Tip = makeTooltip(series, format);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="date" {...axisProps} minTickGap={28} tickFormatter={shortDay} />
          <YAxis {...axisProps} width={58} tickFormatter={axisFormat} allowDecimals={false} />
          <Tooltip content={<Tip />} cursor={{ stroke: CHART.cursor, strokeWidth: 1 }} />
          {series.map((s) => (
            <Line
              key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2}
              dot={false} activeDot={{ r: 4, stroke: CHART.surface, strokeWidth: 2 }} isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StackedBarsChart({
  data, series, format, axisFormat, height = 280,
}: {
  data: Record<string, unknown>[];
  series: SeriesSpec[];
  format: (v: number) => string;
  axisFormat: (v: number) => string;
  height?: number;
}) {
  const Tip = makeTooltip(series, format, series.length > 1 ? { label: 'Total' } : undefined);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid stroke={CHART.grid} vertical={false} />
          <XAxis dataKey="date" {...axisProps} minTickGap={28} tickFormatter={shortDay} />
          <YAxis {...axisProps} width={58} tickFormatter={axisFormat} allowDecimals={false} />
          <Tooltip content={<Tip />} cursor={{ fill: 'hsl(0 0% 100% / 0.04)' }} />
          {series.map((s, i) => (
            <Bar
              key={s.key} dataKey={s.key} name={s.label} stackId="stack" fill={s.color} maxBarSize={18}
              stroke={CHART.surface} strokeWidth={series.length > 1 ? 1 : 0}
              radius={i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Chart or table ───────────────────────────────────────────────────────

export interface Column<T> {
  label: string;
  render: (row: T) => React.ReactNode;
  align?: 'left' | 'right';
}

/** The chart, with the exact numbers behind it a click away. */
export function ChartOrTable<T>({
  legend, chart, rows, columns, rowKey,
}: {
  legend?: React.ReactNode;
  chart: React.ReactNode;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>{legend}</div>
        <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-surface-2/50 p-0.5" role="group" aria-label="View">
          {([['chart', BarChart3], ['table', Table2]] as const).map(([v, Icon]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              aria-label={v === 'chart' ? 'Show chart' : 'Show table'}
              className={cn(
                'rounded-md p-1.5 transition-colors',
                view === v ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      </div>
      {view === 'chart' ? chart : (
        <div className="custom-scrollbar max-h-[320px] overflow-auto rounded-lg border border-border/50">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-surface-2 text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              <tr>
                {columns.map((c) => (
                  <th key={c.label} className={cn('px-3 py-2', c.align === 'right' ? 'text-right' : 'text-left')}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.map((r) => (
                <tr key={rowKey(r)} className="hover:bg-muted/20">
                  {columns.map((c) => (
                    <td key={c.label} className={cn('px-3 py-1.5 tabular', c.align === 'right' ? 'text-right' : 'text-left')}>
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Small pieces ─────────────────────────────────────────────────────────

/** A ranked row: label, numbers, and a bar for its share of the largest. */
export function RankRow({
  label, color, primary, secondary, value, max, dot = true,
}: {
  label: React.ReactNode;
  color: string;
  primary: string;
  secondary?: string;
  value: number;
  max: number;
  /** The swatch, for rows whose colour carries meaning (category). */
  dot?: boolean;
}) {
  const pct = max > 0 ? Math.max((value / max) * 100, value > 0 ? 2 : 0) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-foreground">
          {dot && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />}
          <span className="truncate">{label}</span>
        </span>
        <span className="shrink-0 text-[12px] tabular text-muted-foreground">
          <span className="font-semibold text-foreground">{primary}</span>
          {secondary && <span className="ml-2">{secondary}</span>}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

/** A thin segmented bar for a table cell — parts of one whole, with 2px gaps. */
export function SplitBar({ parts, title }: { parts: { value: number; color: string }[]; title: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (total <= 0) return <div className="h-1.5 w-24 rounded-full bg-muted/40" title={title} />;
  return (
    <div className="flex h-1.5 w-24 gap-[2px] overflow-hidden rounded-full" title={title} role="img" aria-label={title}>
      {parts.filter((p) => p.value > 0).map((p, i) => (
        <div key={i} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />
      ))}
    </div>
  );
}
