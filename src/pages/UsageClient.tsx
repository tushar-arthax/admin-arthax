import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, BadgeIndianRupee, CalendarClock, Coins, Cpu, Layers, Loader2, PieChart, Receipt,
  TrendingUp, TriangleAlert, UserRound, Users, Wallet,
} from 'lucide-react';

import { AdminLayout } from '@/components/layout/AdminLayout';
import { Panel } from '@/components/admin/Panel';
import { StatCard, StatCardSkeleton } from '@/components/admin/StatCard';
import { StatusPill } from '@/components/admin/StatusPill';
import { EmptyState } from '@/components/admin/EmptyState';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  ChartOrTable, Legend, LinesChart, RangeToggle, RankRow, SplitBar, StackedBarsChart,
} from '@/components/admin/usage/UsageCharts';
import { usageApi, type ApiError, type UsageDays, type UsagePerson } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { dateTime, initials, relativeTime, titleCase } from '@/lib/format';
import {
  CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL, MONEY_COLOR, MONEY_LABEL, credits, creditsCompact,
  daysUntil, featureLabel, inr, inrCompact, planState, prettyDate, shortDay,
} from '@/lib/usage';
import { cn } from '@/lib/utils';

/**
 * "By them" vs "automatic": emphasis, not two categories — what the person
 * chose to run is highlighted, background work on their behalf is grey. Blue
 * is free on this page (the money charts here use aqua and orange); the pair
 * clears the validator's CVD and contrast checks, and grey is grey on purpose.
 */
const SELF_COLOR = '#338ced';
const AUTO_COLOR = '#8a8a93';
const ROLE_LABEL: Record<string, string> = { admin: 'Admin', team_lead: 'Team lead', sdr: 'SDR' };

export default function UsageClient() {
  const { orgId } = useParams<{ orgId: string }>();
  const [days, setDays] = useState<UsageDays>(30);
  const [person, setPerson] = useState<UsagePerson | null>(null);

  const { data: d, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey: qk.usageClient(orgId, days),
    queryFn: () => usageApi.client(orgId as string, days),
    enabled: !!orgId,
    placeholderData: keepPreviousData,
  });

  const maxFeature = Math.max(0, ...(d?.by_feature ?? []).map((f) => f.credits));
  const categorySeries = CATEGORIES.map((c) => ({ key: c, label: CATEGORY_LABEL[c], color: CATEGORY_COLOR[c] }));
  const plan = d ? planState(d.plan.state) : null;
  const left = daysUntil(d?.plan.expires_at);

  return (
    <AdminLayout>
      <div className="space-y-6 pb-6">
        <Link to="/usage" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> All clients
        </Link>

        {isError ? (
          <Panel className="border-red-500/30">
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <TriangleAlert className="h-8 w-8 text-red-400" />
              <p className="text-sm font-semibold">Could not load this client</p>
              <p className="text-xs text-muted-foreground">{(error as unknown as ApiError)?.detail}</p>
              <button onClick={() => refetch()} className="rounded-lg border border-border/70 px-4 py-2 text-xs font-semibold hover:border-primary/40 hover:text-primary">Try again</button>
            </div>
          </Panel>
        ) : (
          <>
            {/* ── Header ─────────────────────────────────────────────── */}
            <div className="panel mesh-glow flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-sm font-bold text-primary">
                  {initials(d?.org.name)}
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-xl font-bold text-foreground sm:text-[1.6rem]">{d?.org.name ?? 'Loading…'}</h1>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {plan && <StatusPill tone={plan.tone}>{plan.label}</StatusPill>}
                    {d?.org.status === 'inactive' && <StatusPill tone="danger">Suspended</StatusPill>}
                    {d?.org.admin_email && <span>{d.org.admin_email}</span>}
                    {d?.org.industry && <span>· {d.org.industry}</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                <RangeToggle value={days} onChange={setDays} />
              </div>
            </div>

            {/* ── Plan & wallet ──────────────────────────────────────── */}
            <Panel title="Plan & credits" icon={CalendarClock}>
              {!d ? <div className="shimmer h-24 rounded-lg bg-muted/20" /> : (
                <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                  <Fact label="Plan" value={d.plan.plan_name ?? 'None'} sub={d.plan.price_inr != null ? `${inr(d.plan.price_inr, 0)} / seat · ${d.plan.duration_days} days` : d.plan.on_trial && d.plan.trial_days ? `${d.plan.trial_days}-day trial` : undefined} />
                  <Fact
                    label={d.plan.on_trial ? 'Trial ends' : 'Plan ends'}
                    value={prettyDate(d.plan.expires_at)}
                    sub={left === null ? undefined : left >= 0 ? (left === 0 ? 'today' : `${left} days left`) : `${-left} days ago`}
                    warn={left !== null && left <= 3}
                  />
                  <Fact label="Seats" value={`${d.users_active}${d.plan.seats != null ? ` / ${d.plan.seats}` : ''}`} sub={`${d.users_total} users in total`} warn={d.plan.seats != null && d.users_active >= d.plan.seats} />
                  <Fact label="Credit balance" value={credits(d.wallet.balance)} sub={`alert below ${credits(d.wallet.low_balance_threshold)}`} warn={d.wallet.balance < d.wallet.low_balance_threshold} />
                  <Fact label="Credits, all time" value={`${creditsCompact(d.wallet.lifetime_burned)} used`} sub={`of ${creditsCompact(d.wallet.lifetime_granted)} granted`} />
                  <Fact label="Paid you, all time" value={inr(d.totals.lifetime_revenue_inr, 0)} sub={d.wallet.last_topup_at ? `last top-up ${relativeTime(d.wallet.last_topup_at)}` : 'before GST'} />
                  {d.plan.started_at && <Fact label="Plan started" value={prettyDate(d.plan.started_at)} />}
                  {d.plan.grace_ends_at && <Fact label="Grace ends" value={prettyDate(d.plan.grace_ends_at)} />}
                  {d.plan.next_plan_name && <Fact label="Queued next" value={d.plan.next_plan_name} sub={`starts ${prettyDate(d.plan.next_plan_starts_at)}${d.plan.next_plan_seats ? ` · ${d.plan.next_plan_seats} seats` : ''}`} />}
                  {d.plan.trial_credits != null && <Fact label="Trial credits given" value={credits(d.plan.trial_credits)} />}
                  {d.plan.agreement_reference && <Fact label="Pilot agreement" value={d.plan.agreement_reference} />}
                  <Fact label="Auto-renew" value={d.plan.auto_renew ? 'On' : 'Off'} />
                </div>
              )}
            </Panel>

            {/* ── This period ────────────────────────────────────────── */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {!d ? [0, 1, 2, 3].map((i) => <StatCardSkeleton key={i} index={i} />) : (
                <>
                  <StatCard index={0} label="Credits used" value={credits(d.totals.credits_used)} icon={Coins} tone="purple" hint={`${d.totals.actions.toLocaleString('en-IN')} actions in ${days} days`} />
                  <StatCard index={1} label={MONEY_LABEL.charged} value={inr(d.totals.charged_inr, 0)} icon={TrendingUp} tone="primary" hint="Rupee value of the credits used" />
                  <StatCard index={2} label={MONEY_LABEL.cost} value={inr(d.totals.provider_cost_inr, 0)} icon={Cpu} tone="warning" hint={d.totals.unbilled_cost_inr > 0 ? `${inr(d.totals.unbilled_cost_inr)} of it never charged (${d.totals.failed_requests} failed)` : `${d.totals.provider_requests.toLocaleString('en-IN')} provider requests`} />
                  <StatCard index={3} label={MONEY_LABEL.revenue} value={inr(d.totals.revenue_inr, 0)} icon={BadgeIndianRupee} tone="info" hint={`in the last ${days} days, before GST`} />
                </>
              )}
            </div>

            {/* ── Day by day ─────────────────────────────────────────── */}
            <div className="grid gap-6 xl:grid-cols-2">
              <Panel title="Credits used each day, by category" icon={Layers}>
                {!d ? <div className="shimmer h-[280px] rounded-xl bg-muted/20" /> : (
                  <ChartOrTable
                    legend={<Legend items={categorySeries} />}
                    chart={<StackedBarsChart data={d.daily} series={categorySeries} format={(v) => `${credits(v)} cr`} axisFormat={creditsCompact} />}
                    rows={d.daily}
                    rowKey={(r) => r.date}
                    columns={[
                      { label: 'Day', render: (r) => shortDay(r.date) },
                      ...CATEGORIES.map((c) => ({ label: CATEGORY_LABEL[c], align: 'right' as const, render: (r: typeof d.daily[number]) => credits(r[c]) })),
                      { label: 'Total', align: 'right', render: (r) => credits(r.credits) },
                    ]}
                  />
                )}
              </Panel>
              <Panel title="Each day: usage charged vs AI cost" icon={TrendingUp}>
                {!d ? <div className="shimmer h-[280px] rounded-xl bg-muted/20" /> : (
                  <ChartOrTable
                    legend={<Legend items={[
                      { key: 'charged_inr', label: MONEY_LABEL.charged, color: MONEY_COLOR.charged },
                      { key: 'provider_cost_inr', label: MONEY_LABEL.cost, color: MONEY_COLOR.cost },
                    ]} />}
                    chart={
                      <LinesChart
                        data={d.daily}
                        series={[
                          { key: 'charged_inr', label: MONEY_LABEL.charged, color: MONEY_COLOR.charged },
                          { key: 'provider_cost_inr', label: MONEY_LABEL.cost, color: MONEY_COLOR.cost },
                        ]}
                        format={(v) => inr(v)} axisFormat={inrCompact}
                      />
                    }
                    rows={d.daily}
                    rowKey={(r) => r.date}
                    columns={[
                      { label: 'Day', render: (r) => shortDay(r.date) },
                      { label: MONEY_LABEL.charged, align: 'right', render: (r) => inr(r.charged_inr) },
                      { label: MONEY_LABEL.cost, align: 'right', render: (r) => inr(r.provider_cost_inr) },
                    ]}
                  />
                )}
              </Panel>
            </div>

            {/* ── Team ───────────────────────────────────────────────── */}
            <div className="grid gap-6 xl:grid-cols-3">
              <Panel title="By feature" icon={PieChart}>
                <div className="custom-scrollbar max-h-[420px] space-y-4 overflow-y-auto pr-1">
                  {!d ? <div className="shimmer h-32 rounded-lg bg-muted/20" /> : d.by_feature.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">No usage in this period.</p>
                  ) : d.by_feature.map((f) => (
                    <RankRow
                      key={`${f.feature}-${f.category}`} label={featureLabel(f.feature)} color={CATEGORY_COLOR[f.category] ?? '#71717a'}
                      primary={`${credits(f.credits)} cr`} secondary={`${inr(f.charged_inr)} · ${f.actions}×`}
                      value={f.credits} max={maxFeature}
                    />
                  ))}
                </div>
              </Panel>

              <Panel
                flush className="xl:col-span-2" title="Who used what" icon={Users}
                actions={<Legend items={[{ key: 's', label: 'By them', color: SELF_COLOR }, { key: 'a', label: 'Automatic', color: AUTO_COLOR }]} />}
              >
                <div className="custom-scrollbar max-h-[460px] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 z-10 border-b border-border/50 bg-surface-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 text-left">Person</th>
                        <th className="px-4 py-3 text-right">Credits</th>
                        <th className="px-4 py-3 text-right">Charged</th>
                        <th className="px-4 py-3 text-left">Mostly</th>
                        <th className="px-4 py-3 text-right">Last used</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                      {isLoading ? (
                        <tr><td colSpan={5} className="p-5"><div className="shimmer h-24 rounded-lg bg-muted/20" /></td></tr>
                      ) : (d?.users ?? []).length === 0 ? (
                        <tr><td colSpan={5}><EmptyState icon={Users} title="No users" description="This organisation has no members yet." /></td></tr>
                      ) : d!.users.map((u) => {
                        const clickable = !!u.user_id && u.credits > 0;
                        return (
                          <tr
                            key={u.user_id ?? 'workspace'}
                            tabIndex={clickable ? 0 : undefined}
                            onClick={clickable ? () => setPerson(u) : undefined}
                            onKeyDown={clickable ? (e) => { if (e.key === 'Enter') setPerson(u); } : undefined}
                            className={cn('transition-colors', clickable && 'cursor-pointer hover:bg-muted/20 focus:bg-muted/20 focus:outline-none', !u.is_active && 'opacity-60')}
                          >
                            <td className="max-w-[16rem] px-4 py-3">
                              <p className="truncate font-medium text-foreground">{u.name}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {[u.role ? ROLE_LABEL[u.role] ?? titleCase(u.role) : null, u.team].filter(Boolean).join(' · ') || 'Storage and org-wide jobs'}
                                {!u.is_active && ' · deactivated'}
                              </p>
                              {u.email && <p className="truncate text-[11px] text-muted-foreground/70">{u.email}</p>}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <p className="font-semibold tabular">{credits(u.credits)}</p>
                              {u.credits > 0 && (
                                <div className="mt-1 flex justify-end">
                                  <SplitBar
                                    parts={[{ value: u.direct_credits, color: SELF_COLOR }, { value: u.automatic_credits, color: AUTO_COLOR }]}
                                    title={`By them ${credits(u.direct_credits)} · Automatic ${credits(u.automatic_credits)}`}
                                  />
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right tabular">
                              {inr(u.charged_inr)}
                              <p className="text-[11px] text-muted-foreground">{u.actions.toLocaleString('en-IN')} actions</p>
                            </td>
                            <td className="min-w-[15rem] px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {u.features.slice(0, 2).map((f) => (
                                  <span key={f.feature} className="whitespace-nowrap rounded-md border border-border/60 bg-background/40 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                    {featureLabel(f.feature)} <span className="tabular text-foreground">{creditsCompact(f.credits)}</span>
                                  </span>
                                ))}
                                {u.features.length === 0 && <span className="text-[11px] text-muted-foreground">—</span>}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-muted-foreground">
                              {u.last_used_at ? relativeTime(u.last_used_at) : 'not in this period'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="border-t border-border/50 px-5 py-3 text-[11px] text-muted-foreground">
                  <b className="text-foreground">By them</b>: things the person ran themselves, like Ask Artha or analysing a call.{' '}
                  <b className="text-foreground">Automatic</b>: work ArthaX did for them in the background, like transcribing and analysing their calls or coaching them.
                  Click a person for their day-by-day usage.
                </p>
              </Panel>
            </div>

            {/* ── Payments ───────────────────────────────────────────── */}
            <Panel flush title="Payments" icon={Receipt}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border/50 bg-surface-2/40 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 text-left">When</th>
                      <th className="px-4 py-3 text-left">What</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3 text-right">GST</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-left">Status</th>
                      <th className="px-4 py-3 text-left">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {(d?.purchases ?? []).length === 0 ? (
                      <tr><td colSpan={7}><EmptyState icon={Wallet} title="No payments yet" description="Plan purchases, seat add-ons and credit packs appear here." /></td></tr>
                    ) : d!.purchases.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/20">
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{dateTime(p.at)}</td>
                        <td className="px-4 py-3">
                          <p className="text-[13px] text-foreground">{p.description || p.plan_name || titleCase(p.type)}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {[titleCase(p.type), p.seats ? `${p.seats} seats` : null, p.credits_granted ? `${credits(p.credits_granted)} credits` : null,
                              p.coupon_code ? `coupon ${p.coupon_code} (−${inr(p.discount_inr)})` : null].filter(Boolean).join(' · ')}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right tabular">{inr(p.amount_inr)}</td>
                        <td className="px-4 py-3 text-right tabular text-muted-foreground">{inr(p.gst_inr)}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular">{inr(p.total_inr)}</td>
                        <td className="px-4 py-3">
                          <StatusPill tone={p.status === 'paid' ? 'success' : p.status === 'failed' ? 'danger' : 'neutral'}>{p.status}</StatusPill>
                          {p.gateway === 'simulated' && <p className="mt-1 text-[10px] text-amber-400">simulated</p>}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{p.invoice_number ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
      </div>

      <PersonDialog orgId={orgId} person={person} days={days} onClose={() => setPerson(null)} />
    </AdminLayout>
  );
}

function Fact({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className={cn('mt-1 truncate text-[15px] font-semibold tabular text-foreground', warn && 'text-amber-400')}>{value}</p>
      {sub && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

// ─── One person ───────────────────────────────────────────────────────────

function PersonDialog({ orgId, person, days, onClose }: {
  orgId?: string; person: UsagePerson | null; days: UsageDays; onClose: () => void;
}) {
  const userId = person?.user_id ?? null;
  const { data, isLoading } = useQuery({
    queryKey: qk.usageUser(orgId, userId, days),
    queryFn: () => usageApi.user(orgId as string, userId as string, days),
    enabled: !!orgId && !!userId,
  });
  const maxFeature = Math.max(0, ...(data?.by_feature ?? []).map((f) => f.credits));
  const series = useMemo(() => [
    { key: 'direct_credits', label: 'By them', color: SELF_COLOR },
    { key: 'automatic_credits', label: 'Automatic', color: AUTO_COLOR },
  ], []);
  const activeDays = (data?.daily ?? []).filter((r) => r.actions > 0).length;

  return (
    <Dialog open={!!person} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto custom-scrollbar border-border/60 bg-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <UserRound className="h-5 w-5 text-primary" /> {person?.name}
          </DialogTitle>
          <DialogDescription>
            {[person?.role ? ROLE_LABEL[person.role] ?? person.role : null, person?.team, person?.email].filter(Boolean).join(' · ')} · last {days} days
          </DialogDescription>
        </DialogHeader>

        {person && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Fact label="Credits" value={credits(person.credits)} />
            <Fact label="Charged" value={inr(person.charged_inr)} />
            <Fact label="Actions" value={person.actions.toLocaleString('en-IN')} sub={data ? `on ${activeDays} of ${days} days` : undefined} />
            <Fact label="First used" value={person.first_used_at ? dateTime(person.first_used_at) : '—'} />
            <Fact label="Last used" value={person.last_used_at ? dateTime(person.last_used_at) : '—'} />
          </div>
        )}

        <div className="mt-2 rounded-xl border border-border/60 p-4">
          <p className="mb-3 text-sm font-semibold">Credits each day</p>
          {isLoading || !data ? <div className="shimmer h-[220px] rounded-xl bg-muted/20" /> : (
            <ChartOrTable
              legend={<Legend items={series} />}
              chart={<StackedBarsChart data={data.daily} series={series} format={(v) => `${credits(v)} cr`} axisFormat={creditsCompact} height={220} />}
              rows={data.daily.filter((r) => r.actions > 0)}
              rowKey={(r) => r.date}
              columns={[
                { label: 'Day', render: (r) => shortDay(r.date) },
                { label: 'Actions', align: 'right', render: (r) => r.actions },
                { label: 'By them', align: 'right', render: (r) => credits(r.direct_credits) },
                { label: 'Automatic', align: 'right', render: (r) => credits(r.automatic_credits) },
                { label: 'Charged', align: 'right', render: (r) => inr(r.charged_inr) },
              ]}
            />
          )}
        </div>

        <div className="rounded-xl border border-border/60 p-4">
          <p className="mb-3 text-sm font-semibold">What they used</p>
          {isLoading || !data ? <div className="shimmer h-24 rounded-lg bg-muted/20" /> : data.by_feature.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">Nothing in this period.</p>
          ) : (
            <div className="space-y-4">
              {data.by_feature.map((f) => (
                <div key={`${f.feature}-${f.category}`}>
                  <RankRow
                    label={featureLabel(f.feature)} color={CATEGORY_COLOR[f.category] ?? '#71717a'}
                    primary={`${credits(f.credits)} cr`} secondary={`${inr(f.charged_inr)} · ${f.actions}×`}
                    value={f.credits} max={maxFeature}
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {CATEGORY_LABEL[f.category] ?? 'Other'} · first {f.first_at ? dateTime(f.first_at) : '—'} · last {f.last_at ? dateTime(f.last_at) : '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
