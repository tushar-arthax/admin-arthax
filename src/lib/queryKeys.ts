/**
 * Every cache key the portal uses, in one place.
 *
 * Mutations write their server response straight into these caches, so a key
 * that is spelled differently in two files means an update lands in a cache
 * nothing is reading and the screen goes stale. Import from here, always.
 */
export const qk = {
  dashboard: ['adminDashboard'] as const,

  tickets: ['adminTickets'] as const,
  ticketMessages: (ticketId: string) => ['adminTicketMessages', ticketId] as const,

  /** Prefix for everything client-list shaped: invalidate this to refresh all. */
  clients: ['clients'] as const,
  clientPage: (params: { page: number; size: number; search: string; status: string }) =>
    ['clients', 'page', params] as const,
  clientOptions: ['clients', 'options'] as const,

  notificationHistory: ['adminNotificationHistory'] as const,

  supportOrgs: (search: string) => ['supportOrgs', search] as const,
  supportTargets: (orgId: string | null) => ['supportTargets', orgId] as const,
  supportSessions: ['supportSessions'] as const,
  supportEvents: (grantId: string | undefined) => ['supportEvents', grantId] as const,

  ivrMonitor: ['ivrMonitor'] as const,

  coupons: ['coupons'] as const,
  couponRedemptions: (id: string | undefined) => ['coupons', 'redemptions', id] as const,
  billingPlans: ['billingPlans'] as const,

  usageOverview: (days: number) => ['usage', 'overview', days] as const,
  usageClients: (days: number) => ['usage', 'clients', days] as const,
  usageClient: (orgId: string | undefined, days: number) => ['usage', 'client', orgId, days] as const,
  usageUser: (orgId: string | undefined, userId: string | null, days: number) =>
    ['usage', 'user', orgId, userId, days] as const,
} as const;
