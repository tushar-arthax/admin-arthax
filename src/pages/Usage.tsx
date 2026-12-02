import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowDown, ArrowUp, BadgeIndianRupee, Building2, ChevronRight, Cpu, Layers, Loader2, PieChart,
  Receipt, Search, Scale, TrendingUp, TriangleAlert, Wallet,
} from 'lucide-react';

import { AdminLayout } from '@/components/layout/AdminLayout';
import { PageHeader } from '@/components/admin/PageHeader';
import { Panel } from '@/components/admin/Panel';
import { StatCard, StatCardSkeleton } from '@/components/admin/StatCard';
import { StatusPill } from '@/components/admin/StatusPill';
import { EmptyState } from '@/components/admin/EmptyState';
import {
  ChartOrTable, Legend, LinesChart, RangeToggle, RankRow, SplitBar,
} from '@/components/admin/usage/UsageCharts';
import { usageApi, type ApiError, type UsageClientRow, type UsageDays } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { relativeTime } from '@/lib/format';
import {
  CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL, MONEY_COLOR, MONEY_LABEL, PLAN_STATE, credits,
  creditsCompact, cumulative, daysUntil, featureLabel, inr, inrCompact, planState, prettyDate, shortDay,
} from '@/lib/usage';
import { cn } from '@/lib/utils';

type SortKey = 'name' | 'charged_inr' | 'credits_used' | 'provider_cost_inr' | 'revenue_inr' | 'credit_balance' | 'last_active_at';

const NEUTRAL_BAR = '#71717a';

export default function Usage() {
  const navigate = useNavigate();
  const [days, setDays] = useState<UsageDays>(30);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'charged_inr', dir: 'desc' });

  const overview = useQuery({
    queryKey: qk.usageOverview(days),
    queryFn: () => usageApi.overview(days),
    placeholderData: keepPreviousData,
  });
  const clients = useQuery({
    queryKey: qk.usageClients(days),
    queryFn: () => usageApi.clients(days),
    placeholderData: keepPreviousData,
  });

  const o = overview.data;
  const t = o?.totals;

  const running = useMemo(
    () => cumulative(o?.daily ?? [], ['revenue_inr', 'provider_cost_inr']),
    [o?.daily],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (clients.data?.items ?? []).filter((c) =>
      (planFilter === 'all' || c.plan_state === planFilter) && (!q || c.name.toLowerCase().includes(q)));
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[sort.key] ?? '';
      const bv = b[sort.key] ?? '';
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [clients.data, search, planFilter, sort]);

  const maxCategory = Math.max(0, ...(o?.by_category ?? []).map((c) => c.credits));
  const features = o?.by_feature ?? [];
  const maxFeature = Math.max(0, ...features.map((f) => f.credits));
  const maxPlan = Math.max(0, ...(o?.plan_mix ?? []).map((p) => p.count));

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' }));

  const SortHead = ({ k, label, right }: { k: SortKey; label: string; right?: boolean }) => (
    <th className={cn('px-4 py-3.5', right ? 'text-right' : 'text-left')}>
      <button
        onClick={() => toggleSort(k)}
        className={cn('inline-flex items-center gap-1 uppercase tracking-[0.1em] hover:text-foreground', sort.key === k && 'text-foreground')}
      >
        {label}
        {sort.key === k && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
      </button>
    </th>
  );

  return (
    <AdminLayout>
      <div className="space-y-6 pb-6">
        <PageHeader
          icon={Wallet}
          title="Usage & Costs"
          description="What every client is on, what they use and who uses it — and what that costs ArthaX against what they pay. Usage is in credits; money is in rupees before GST."
          actions={
            <>
              {(overview.isFetching || clients.isFetching) && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              <RangeToggle value={days} onChange={setDays} />
            </>
          }
        />

        {overview.isError ? (
          <Panel className="border-red-500/30">
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <TriangleAlert className="h-8 w-8 text-red-400" />
              <p className="text-sm font-semibold">Could not load usage</p>
              <p className="text-xs text-muted-foreground">{(overview.error as unknown as ApiError)?.detail}</p>
              <button onClick={() => overview.refetch()} className="rounded-lg border border-border/70 px-4 py-2 text-xs font-semibold hover:border-primary/40 hover:text-primary">
                Try again
              </button>
            </div>
          </Panel>
        ) : (
          <>
            {/* ── Headline numbers ─────────────────────────────────────── */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {!t ? [0, 1, 2, 3, 4].map((i) => <StatCardSkeleton key={i} index={i} />) : (
                <>
                  <StatCard
                    index={0} label={MONEY_LABEL.revenue} value={inr(t.revenue_inr, 0)} icon={BadgeIndianRupee} tone="info"
                    hint={`${t.payments} payment${t.payments === 1 ? '' : 's'} · GST ${inr(t.gst_collected_inr, 0)} on top${t.simulated_revenue_inr > 0 ? ` · ${inr(t.simulated_revenue_inr, 0)} simulated` : ''}`}
                  />
                  <StatCard
                    index={1} label={MONEY_LABEL.cost} value={inr(t.provider_cost_inr, 0)} icon={Cpu} tone="warning"
                    hint={`${t.provider_requests.toLocaleString('en-IN')} provider requests · ${t.failed_requests} failed`}
                  />
                  <StatCard
                    index={2} label="Net" value={inr(t.net_inr, 0)} icon={Scale} tone={t.net_inr >= 0 ? 'success' : 'danger'}
                    hint="Paid to you minus AI & speech cost"
                  />
                  <StatCard
                    index={3} label={MONEY_LABEL.charged} value={inr(t.charged_inr, 0)} icon={TrendingUp} tone="primary"
                    hint={`${credits(t.credits_used)} credits in ${t.actions.toLocaleString('en-IN')} actions`}
                  />
                  <StatCard
                    index={4} label="Unbilled AI cost" value={inr(t.unbilled_cost_inr, 0)} icon={TriangleAlert}
                    tone={t.unbilled_cost_inr > 0 ? 'danger' : 'neutral'}
                    hint="Paid to providers, charged to nobody (failures, retries)"
                  />
                </>
              )}
            </div>

            {/* ── Money charts ─────────────────────────────────────────── */}
            <div className="grid gap-6 xl:grid-cols-2">
              <Panel title="Money in vs AI cost — running total" icon={Scale}>
                {!o ? <div className="shimmer h-[280px] rounded-xl bg-muted/20" /> : (
                  <ChartOrTable
                    legend={<Legend items={[
                      { key: 'revenue_inr', label: MONEY_LABEL.revenue, color: MONEY_COLOR.revenue },
                      { key: 'provider_cost_inr', label: MONEY_LABEL.cost, color: MONEY_COLOR.cost },
                    ]} />}
                    chart={
                      <LinesChart
                        data={running}
                        series={[
                          { key: 'revenue_inr', label: MONEY_LABEL.revenue, color: MONEY_COLOR.revenue },
                          { key: 'provider_cost_inr', label: MONEY_LABEL.cost, color: MONEY_COLOR.cost },
                        ]}
                        format={(v) => inr(v)} axisFormat={inrCompact}
                      />
                    }
                    rows={o.daily}
                    rowKey={(r) => r.date}
                    columns={[
                      { label: 'Day', render: (r) => shortDay(r.date) },
                      { label: MONEY_LABEL.revenue, align: 'right', render: (r) => inr(r.revenue_inr) },
                      { label: MONEY_LABEL.cost, align: 'right', render: (r) => inr(r.provider_cost_inr) },
                      { label: 'Net that day', align: 'right', render: (r) => inr(r.revenue_inr - r.provider_cost_inr) },
                    ]}
                  />
                )}
              </Panel>

              <Panel title="Each day: usage charged vs AI cost" icon={TrendingUp}>
                {!o ? <div className="shimmer h-[280px] rounded-xl bg-muted/20" /> : (
                  <ChartOrTable
                    legend={<Legend items={[
                      { key: 'charged_inr', label: MONEY_LABEL.charged, color: MONEY_COLOR.charged },
                      { key: 'provider_cost_inr', label: MONEY_LABEL.cost, color: MONEY_COLOR.cost },
                    ]} />}
                    chart={
                      <LinesChart
                        data={o.daily}
                        series={[
                          { key: 'charged_inr', label: MONEY_LABEL.charged, color: MONEY_COLOR.charged },
                          { key: 'provider_cost_inr', label: MONEY_LABEL.cost, color: MONEY_COLOR.cost },
                        ]}
                        format={(v) => inr(v)} axisFormat={inrCompact}
                      />
                    }
                    rows={o.daily}
                    rowKey={(r) => r.date}
                    columns={[
                      { label: 'Day', render: (r) => shortDay(r.date) },
                      { label: 'Credits', align: 'right', render: (r) => credits(r.credits) },
                      { label: MONEY_LABEL.charged, align: 'right', render: (r) => inr(r.charged_inr) },
                      { label: MONEY_LABEL.cost, align: 'right', render: (r) => inr(r.provider_cost_inr) },
                    ]}
                  />
                )}
              </Panel>
            </div>

            {/* ── Where it goes ────────────────────────────────────────── */}
            <div className="grid gap-6 lg:grid-cols-3">
              <Panel title="By category" icon={Layers}>
                <div className="space-y-4">
                  {!o ? <div className="shimmer h-32 rounded-lg bg-muted/20" /> : CATEGORIES.map((cat) => {
                    const row = o.by_category.find((c) => c.category === cat);
                    return (
                      <RankRow
                        key={cat} label={CATEGORY_LABEL[cat]} color={CATEGORY_COLOR[cat]}
                        primary={`${credits(row?.credits)} cr`} secondary={inr(row?.charged_inr)}
                        value={row?.credits ?? 0} max={maxCategory}
                      />
                    );
                  })}
                  <p className="pt-1 text-[11px] text-muted-foreground">Credits used, and their rupee value, in the last {days} days.</p>
                </div>
              </Panel>

              <Panel title="By feature" icon={PieChart}>
                <div className="custom-scrollbar max-h-[260px] space-y-4 overflow-y-auto pr-1">
                  {!o ? <div className="shimmer h-32 rounded-lg bg-muted/20" /> : features.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">No usage in this period.</p>
                  ) : features.map((f) => (
                    <RankRow
                      key={`${f.feature}-${f.category}`} label={featureLabel(f.feature)} color={CATEGORY_COLOR[f.category] ?? NEUTRAL_BAR}
                      primary={`${credits(f.credits)} cr`} secondary={`${f.actions.toLocaleString('en-IN')}×`}
                      value={f.credits} max={maxFeature}
                    />
                  ))}
                </div>
              </Panel>

              <Panel title="Plans" icon={Receipt}>
                <div className="space-y-4">
                  {!o ? <div className="shimmer h-32 rounded-lg bg-muted/20" /> : o.plan_mix.map((p) => (
                    <RankRow
                      key={p.state} label={<StatusPill tone={planState(p.state).tone}>{planState(p.state).label}</StatusPill>}
                      color={NEUTRAL_BAR} dot={false} primary={`${p.count}`} secondary={p.count === 1 ? 'client' : 'clients'}
                      value={p.count} max={maxPlan}
                    />
                  ))}
                </div>
              </Panel>
            </div>
          </>
        )}

        {/* ── Every client ─────────────────────────────────────────────── */}
        <Panel
          flush
          title="Clients"
          icon={Building2}
          actions={
            <div className="flex items-center gap-2">
              {/* Widths on the wrappers: `.field` is w-full by design. */}
              <div className="w-32 sm:w-40">
                <select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)} className="field h-9 text-[13px]" style={{ paddingTop: 0, paddingBottom: 0 }} aria-label="Filter by plan">
                  <option value="all">All plans</option>
                  {Object.entries(PLAN_STATE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div className="relative w-36 sm:w-52">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search clients…" className="field h-9 text-[13px]" style={{ paddingTop: 0, paddingBottom: 0, paddingLeft: '2.25rem' }} />
              </div>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border/50 bg-surface-2/40 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                <tr>
                  <SortHead k="name" label="Client" />
                  <th className="px-4 py-3.5 text-left">Plan</th>
                  <th className="px-4 py-3.5 text-left">Users</th>
                  <SortHead k="credits_used" label="Used" right />
                  <SortHead k="charged_inr" label="Charged" right />
                  <SortHead k="provider_cost_inr" label="AI cost" right />
                  <SortHead k="revenue_inr" label="Paid you" right />
                  <SortHead k="credit_balance" label="Balance" right />
                  <SortHead k="last_active_at" label="Last active" right />
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {clients.isLoading ? [0, 1, 2].map((i) => (
                  <tr key={i}><td colSpan={10} className="px-5 py-4"><div className="shimmer h-10 rounded-lg bg-muted/20" /></td></tr>
                )) : rows.length === 0 ? (
                  <tr><td colSpan={10}><EmptyState icon={Building2} title="No clients match" description="Change the search or the plan filter." /></td></tr>
                ) : rows.map((c) => <ClientRow key={c.org_id} c={c} onOpen={() => navigate(`/usage/${c.org_id}`)} />)}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border/50 px-5 py-3 text-[11px] text-muted-foreground">
            Used, Charged, AI cost and Paid you cover the last {days} days. Balance and plan are as of now. Click a client for its team and day-by-day detail.
          </p>
        </Panel>
      </div>
    </AdminLayout>
  );
}

function ClientRow({ c, onOpen }: { c: UsageClientRow; onOpen: () => void }) {
  const plan = planState(c.plan_state);
  const left = daysUntil(c.expires_at);
  const full = c.seats != null && c.users_active >= c.seats;
  return (
    <tr
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}
      className="cursor-pointer transition-colors hover:bg-muted/20 focus:bg-muted/20 focus:outline-none"
    >
      <td className="px-4 py-3.5">
        <p className="font-semibold text-foreground">{c.name}</p>
        {c.org_status === 'inactive' && <StatusPill tone="danger" className="mt-1">Suspended</StatusPill>}
      </td>
      <td className="px-4 py-3.5">
        <StatusPill tone={plan.tone}>{plan.label}</StatusPill>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {c.plan_name && c.plan_state !== 'trial' ? `${c.plan_name} · ` : ''}
          {c.expires_at
            ? left !== null && left >= 0
              ? <span className={cn(left <= 3 && 'font-semibold text-amber-400')}>ends {prettyDate(c.expires_at)} ({left === 0 ? 'today' : `${left}d`})</span>
              : <>ended {prettyDate(c.expires_at)}</>
            : '—'}
        </p>
      </td>
      <td className="px-4 py-3.5 tabular">
        <span className={cn(full && 'font-semibold text-amber-400')}>{c.users_active}{c.seats != null ? ` / ${c.seats}` : ''}</span>
        <p className="text-[11px] text-muted-foreground">{c.seats != null ? 'active / seats' : 'active'}</p>
      </td>
      <td className="px-4 py-3.5 text-right">
        <p className="font-semibold tabular text-foreground">{creditsCompact(c.credits_used)}</p>
        <div className="mt-1 flex justify-end">
          <SplitBar
            parts={CATEGORIES.map((k) => ({ value: c.by_category[k] ?? 0, color: CATEGORY_COLOR[k] }))}
            title={CATEGORIES.map((k) => `${CATEGORY_LABEL[k]} ${credits(c.by_category[k])}`).join(' · ')}
          />
        </div>
      </td>
      <td className="px-4 py-3.5 text-right font-semibold tabular">{inr(c.charged_inr, 0)}</td>
      <td className="px-4 py-3.5 text-right tabular text-muted-foreground">{inr(c.provider_cost_inr, 0)}</td>
      <td className="px-4 py-3.5 text-right tabular">
        <span className="font-semibold">{inr(c.revenue_inr, 0)}</span>
        <p className="text-[11px] text-muted-foreground">{inr(c.lifetime_revenue_inr, 0)} all time</p>
      </td>
      <td className="px-4 py-3.5 text-right tabular">{credits(c.credit_balance)}</td>
      <td className="px-4 py-3.5 text-right text-xs text-muted-foreground">{c.last_active_at ? relativeTime(c.last_active_at) : 'never'}</td>
      <td className="pr-3 text-muted-foreground"><ChevronRight className="h-4 w-4" /></td>
    </tr>
  );
}
