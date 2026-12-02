// Local dev with VITE_PROXY_TARGET set: call our own origin and let the Vite
// proxy (vite.config.ts) forward /api to the remote backend. The browser never
// makes a cross-origin request, so the server's CORS allow-list never has to
// include localhost. Ignored in builds — the proxy only exists in `vite` dev.
const USE_DEV_PROXY = import.meta.env.DEV && !!import.meta.env.VITE_PROXY_TARGET;
const BASE_URL = USE_DEV_PROXY ? '' : (import.meta.env.VITE_API_URL || 'http://localhost:8000');

// Dispatched on window when the API rejects our token. AuthContext listens.
export const UNAUTHORIZED_EVENT = 'arthax-admin:unauthorized';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: 'super_admin';
}

export interface LoginResponse {
  access_token: string;
  user: AuthUser;
}


export type NotificationType = 'system' | 'automatic' | 'admin' | 'information' | 'alert';

export interface AdminNotification {
  id: string;
  org_id?: string;
  title: string;
  message: string;
  notification_type: NotificationType;
  created_at: string;
}

export interface SendNotificationRequest {
  title: string;
  message: string;
  notification_type: NotificationType;
  org_id?: string | null;
}

export type TicketCategory = 'bug' | 'feature_request' | 'billing' | 'how_to' | 'general';
export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';
export type TicketStatus = 'open' | 'in_progress' | 'waiting_for_client' | 'resolved' | 'closed' | 'reopened';
export type SenderType = 'client' | 'Superadmin' | 'admin';

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_type: SenderType;
  sender_id: string;
  sender_name: string;
  content: string;
  attachment_url?: string;
  is_internal: boolean;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  ticket_number: string;
  org_id: string;
  category: TicketCategory;
  priority: TicketPriority;
   org_name?: string;
  subject: string;
  description: string;
  status: TicketStatus;
  assigned_to?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ApiError {
  detail: string;
  status?: number;
}

export interface AdminDashboardData {
  users: {
    total: number;
    by_role: Record<string, number>;
  };
  organizations: {
    total: number;
  };
  helpdesk: {
    total: number;
    by_status: Record<string, number>;
    trends: Array<{ date: string; opened: number; resolved: number }>;
  };
}

// ─── HTTP client ─────────────────────────────────────────────────────────────

function getToken(): string | null {
  return localStorage.getItem('arthax_admin_token');
}

function buildHeaders(): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || body.message || detail;
    } catch { }
    if (res.status === 401) {
      // The token is gone or expired. Tell the app once, here, so every
      // screen tears down together instead of each query rendering its own
      // "failed to load" against a session that no longer exists.
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw { detail, status: res.status } as ApiError;
  }
  if (res.status === 204) return undefined as unknown as T;
  return res.json() as Promise<T>;
}

export const apiClient = {
  async get<T>(path: string): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, { headers: buildHeaders() });
    return handleResponse<T>(res);
  },
  async post<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST', headers: buildHeaders(), body: body ? JSON.stringify(body) : undefined,
    });
    return handleResponse<T>(res);
  },
  async put<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'PUT', headers: buildHeaders(), body: body ? JSON.stringify(body) : undefined,
    });
    return handleResponse<T>(res);
  },
  async patch<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'PATCH', 
      headers: buildHeaders(), 
      body: body ? JSON.stringify(body) : undefined,
    });
    return handleResponse<T>(res);
  }
};

// ─── Endpoints ───────────────────────────────────────────────────────────

/** Step 1 passed: a code was emailed. No session yet. */
export interface AdminLoginChallenge {
  two_factor_required: true;
  challenge_token: string;
  expires_in: number;
  resend_after: number;
  email_hint: string;
}

export const authApi = {
  /** Step 1: password. Never returns a session — emails an 8-digit code. */
  adminLogin: (email: string, password: string) =>
    apiClient.post<AdminLoginChallenge>('/api/admin/auth/login', { email, password }),
  /** Step 2: the emailed code. Returns the session. */
  verify2fa: (challengeToken: string, code: string) =>
    apiClient.post<LoginResponse>('/api/admin/auth/verify-2fa', { challenge_token: challengeToken, code }),
  resend2fa: (challengeToken: string) =>
    apiClient.post<{ message: string; resend_after: number }>('/api/admin/auth/resend-2fa', { challenge_token: challengeToken }),
  logout: () => apiClient.post<{message: string}>('/api/admin/auth/logout'),
};

export const adminSupportApi = {
  list: () => 
    apiClient.get<SupportTicket[]>('/api/admin/support/tickets'),
  getMessages: (id: string) => 
    apiClient.get<SupportMessage[]>(`/api/admin/support/tickets/${id}/messages`),
  updateStatus: (id: string, status: TicketStatus) => 
    apiClient.put<{ message: string }>(`/api/admin/support/tickets/${id}/status`, { status }),
  reply: (id: string, data: { content: string; is_internal: boolean }) => 
    apiClient.post<SupportMessage>(`/api/admin/support/tickets/${id}/messages`, data),
};

/** One provisioned client, with its live trial and activation state. */
export interface ClientRow {
  id: string;
  org_id: string;
  company_name: string;
  admin_name: string;
  admin_email: string;
  admin_phone?: string | null;
  admin_title?: string | null;
  business_type?: string | null;
  gst_number?: string | null;
  pan_number?: string | null;
  cin_number?: string | null;
  registered_address?: string | null;
  industry?: string | null;
  status: string;
  created_at: string;
  trial_days?: number | null;
  trial_credits?: number | string | null;
  pilot_seats?: number | null;
  agreement_reference?: string | null;
  agreement_effective_date?: string | null;
  welcome_email_sent_at?: string | null;
  plan_state?: string | null;
  trial_ends_at?: string | null;
  credit_balance?: number | string | null;
  activation_pending?: boolean | null;
  activated_at?: string | null;
  pilot_agreement_accepted_at?: string | null;
  /** Active members now — counted against plan_seats (paid) or pilot_seats (trial). */
  seats_used?: number | null;
  plan_seats?: number | null;
}

export interface OnboardClientRequest {
  company_name: string;
  admin_name: string;
  admin_email: string;
  admin_phone?: string;
  admin_title?: string;
  business_type?: string;
  gst_number?: string;
  pan_number?: string;
  cin_number?: string;
  registered_address?: string;
  industry?: string;
  /** Omit for no trial (and no pilot agreement). */
  trial_days?: number;
  trial_credits?: number;
  pilot_seats?: number;
  /** YYYY-MM-DD, IST calendar date. Defaults to today on the server. */
  agreement_effective_date?: string;
  agreement_reference?: string;
}

export type ClientStatusFilter = 'all' | 'active' | 'suspended' | 'pending';

export interface ClientCounts {
  all: number;
  active: number;
  suspended: number;
  pending: number;
  on_trial: number;
}

export interface ClientPage {
  items: ClientRow[];
  /** Rows matching the search + status filter. */
  total: number;
  page: number;
  size: number;
  pages: number;
  /** Totals across all clients, unaffected by the search. */
  counts: ClientCounts;
}

export interface ClientOption {
  org_id: string;
  company_name: string;
}

export interface ClientPageParams {
  page: number;
  size: number;
  search?: string;
  status?: ClientStatusFilter;
}

export const adminClientsApi = {
  /** One page of clients, searched and filtered on the server. */
  page: ({ page, size, search, status }: ClientPageParams) => {
    const sp = new URLSearchParams({ page: String(page), size: String(size) });
    if (search?.trim()) sp.set('search', search.trim());
    if (status && status !== 'all') sp.set('status', status);
    return apiClient.get<ClientPage>(`/api/admin/clients?${sp.toString()}`);
  },
  /** Org id + name for every client, A–Z — for dropdowns. */
  options: () => apiClient.get<ClientOption[]>('/api/admin/clients/options'),
  onboard: (data: OnboardClientRequest) => apiClient.post<ClientRow>('/api/admin/clients/onboard', data),
  /** Give, extend, shorten or reopen a trial. `ends_on` is a bare YYYY-MM-DD (IST). */
  updateTrial: (orgId: string, data: { ends_on: string; add_credits?: number; seats?: number }) =>
    apiClient.put<ClientRow>(`/api/admin/clients/${orgId}/trial`, data),
  resendWelcome: (orgId: string) =>
    apiClient.post<ClientRow>(`/api/admin/clients/${orgId}/resend-welcome`),
   deactivate: (orgId: string) => 
    apiClient.patch<{ message: string }>(`/api/admin/organizations/${orgId}/deactivate`),
   activate: (orgId: string) => 
    apiClient.patch<{ message: string }>(`/api/admin/organizations/${orgId}/activate`),
};

export const adminAnalyticsApi = {
  getDashboard: () => apiClient.get<AdminDashboardData>('/api/admin/analytics/dashboard'),
};

export const adminNotificationApi = {
  send: (data: SendNotificationRequest) =>
    apiClient.post<{ message: string }>('/api/admin/notifications/send', data),
  getHistory: (limit: number = 50) =>
    apiClient.get<AdminNotification[]>(`/api/admin/notifications/history?limit=${limit}`),
};

// ─── Support Access ──────────────────────────────────────────────────────
// Opening a session mints a token that resolves to a real user inside the
// client's org. No client credential is involved at any point — the token is
// issued on this super admin's own authority.

export type SupportScope = 'read' | 'write';

export interface SupportOrg {
  id: string;
  name: string;
  status?: string;
  user_count: number;
}

export interface SupportTargetUser {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'team_lead' | 'sdr';
  is_active: boolean;
  team_name?: string | null;
}

export interface SupportGrant {
  id: string;
  org_id: string;
  org_name?: string | null;
  actor_email?: string | null;
  target_email?: string | null;
  target_role?: string | null;
  scope: SupportScope;
  reason: string;
  ticket_ref?: string | null;
  started_at?: string | null;
  expires_at?: string | null;
  revoked_at?: string | null;
  request_count: number;
  is_active: boolean;
}

export interface SupportEvent {
  occurred_at: string;
  method: string;
  route_template: string;
  status_code?: number | null;
}

export interface OpenSessionRequest {
  target_user_id: string;
  scope: SupportScope;
  reason: string;
  ticket_ref?: string | null;
  minutes: number;
}

export interface OpenSessionResponse {
  grant: SupportGrant;
  access_token: string;
  token_type: string;
}

const BASE = '/api/admin/support-access';

export const supportAccessApi = {
  listOrgs: (search?: string) =>
    apiClient.get<SupportOrg[]>(
      `${BASE}/organizations${search ? `?search=${encodeURIComponent(search)}` : ''}`,
    ),
  listTargets: (orgId: string) =>
    apiClient.get<SupportTargetUser[]>(`${BASE}/organizations/${orgId}/users`),
  openSession: (data: OpenSessionRequest) =>
    apiClient.post<OpenSessionResponse>(`${BASE}/sessions`, data),
  listSessions: (params?: { orgId?: string; activeOnly?: boolean; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.orgId) sp.set('org_id', params.orgId);
    if (params?.activeOnly) sp.set('active_only', 'true');
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return apiClient.get<SupportGrant[]>(`${BASE}/sessions${qs ? `?${qs}` : ''}`);
  },
  listEvents: (grantId: string) =>
    apiClient.get<SupportEvent[]>(`${BASE}/sessions/${grantId}/events`),
  endSession: (grantId: string) =>
    apiClient.post<SupportGrant>(`${BASE}/sessions/${grantId}/end`),
};

// ─── IVR / TeleCMI ─────────────────────────────────────────────────────────
// Mirrors app/routers/telephony.py (admin_router). One row per client that
// has connected the TeleCMI app ArthaX created for them.

export interface IvrClientRow {
  org_id: string;
  org_name: string;
  app_id: string;
  region: string;
  is_enabled: boolean;
  /** Connected and has numbers, so IVR can run. */
  ready: boolean;
  connected_at: string | null;
  number_mode: 'shared' | 'dedicated';
  numbers: string[];
  max_channels: number;
  currency: string;
  last_balance: string | null;
  /** Set when TeleCMI rejected the saved secret on the last check. */
  verify_error: string | null;
  reps_on_ivr: number;
  calls_7d: number;
  answered_7d: number;
  talk_minutes_7d: number;
  live_now: number;
  last_webhook_at: string | null;
  failures_7d: number;
  latest_failure: string | null;
}

export interface IvrMonitor {
  /** The one URL to paste into every client app's Webhooks tab in TeleCMI. */
  webhook_url: string | null;
  webhook_configured: boolean;
  orgs: IvrClientRow[];
}

export const ivrApi = {
  monitor: () => apiClient.get<IvrMonitor>('/api/admin/telephony'),
  refresh: (orgId: string) => apiClient.post<IvrMonitor>(`/api/admin/telephony/${orgId}/refresh`),
  setEnabled: (orgId: string, enabled: boolean) =>
    apiClient.post<IvrMonitor>(`/api/admin/telephony/${orgId}/enable`, { enabled }),
  /** Release the org's TeleCMI app; its reps go back to native calling. */
  disconnect: (orgId: string) => apiClient.post<IvrMonitor>(`/api/admin/telephony/${orgId}/disconnect`),
};

// ─── Coupons ───────────────────────────────────────────────────────────────
// Mirrors /api/admin/billing/coupons (app/routers/billing.py). Plan purchases
// only, one payment; the discount comes off the price before GST and never
// off the credits.

export type CouponType = 'percent' | 'fixed';

export interface Coupon {
  id: string;
  code: string;
  description?: string | null;
  discount_type: CouponType;
  percent_off?: number | string | null;
  amount_off_inr?: number | string | null;
  max_discount_inr?: number | string | null;
  min_order_inr?: number | string | null;
  /** null = every plan */
  plan_codes?: string[] | null;
  /** null = public */
  org_ids?: string[] | null;
  max_redemptions?: number | null;
  max_per_org?: number | null;
  first_purchase_only: boolean;
  /** Naive IST, e.g. 2026-12-01T00:00:00 */
  valid_from?: string | null;
  valid_until?: string | null;
  is_active: boolean;
  created_at?: string | null;
  uses: number;
  total_discount_inr: number | string;
}

export type CouponInput = Omit<Coupon, 'id' | 'uses' | 'total_discount_inr' | 'created_at'>;

export interface CouponRedemption {
  purchase_id: string;
  org_id: string;
  org_name?: string | null;
  invoice_number?: string | null;
  description?: string | null;
  list_amount_inr?: number | string | null;
  discount_inr: number | string;
  amount_inr: number | string;
  total_amount_inr: number | string;
  paid_at: string;
}

export interface BillingPlanOption {
  id: string;
  plan_code: string;
  plan_name: string;
  price_inr: number | string;
  duration_days: number;
  min_seats: number;
}

export const couponsApi = {
  list: () => apiClient.get<Coupon[]>('/api/admin/billing/coupons'),
  create: (data: CouponInput) => apiClient.post<Coupon>('/api/admin/billing/coupons', data),
  update: (id: string, data: Partial<CouponInput>) =>
    apiClient.patch<Coupon>(`/api/admin/billing/coupons/${id}`, data),
  redemptions: (id: string) =>
    apiClient.get<CouponRedemption[]>(`/api/admin/billing/coupons/${id}/redemptions`),
  /** The plans a coupon can be limited to. */
  plans: () => apiClient.get<BillingPlanOption[]>('/api/billing/plans'),
};

// ─── Usage & Costs ─────────────────────────────────────────────────────────
// Mirrors app/routers/admin_usage.py. Money is in rupees; usage is in credits.
// "Charged" is the rupee value of the credits a client used; "provider cost" is
// what ArthaX paid the AI and speech providers (kept 90 days); "revenue" is
// what clients paid ArthaX, before GST.

export type UsageCategory = 'ai' | 'transcription' | 'storage';
export type UsageDays = 7 | 30 | 90;

export interface UsageFeatureRow {
  feature: string;
  category: UsageCategory | 'other';
  credits: number;
  charged_inr: number;
  actions: number;
}

export interface UsageOverview {
  period_days: number;
  start: string;
  end: string;
  totals: {
    revenue_inr: number;
    gst_collected_inr: number;
    payments: number;
    simulated_revenue_inr: number;
    provider_cost_inr: number;
    unbilled_cost_inr: number;
    provider_requests: number;
    failed_requests: number;
    net_inr: number;
    credits_used: number;
    charged_inr: number;
    actions: number;
    organizations: number;
  };
  daily: { date: string; revenue_inr: number; provider_cost_inr: number; charged_inr: number; credits: number }[];
  by_category: { category: UsageCategory | 'other'; credits: number; charged_inr: number; actions: number }[];
  by_feature: UsageFeatureRow[];
  plan_mix: { state: string; count: number }[];
  top_clients: { org_id: string; name: string; credits: number; charged_inr: number; actions: number }[];
}

export interface UsageClientRow {
  org_id: string;
  name: string;
  org_status: string;
  plan_state: string;
  plan_name: string | null;
  plan_code: string | null;
  expires_at: string | null;
  seats: number | null;
  users_active: number;
  users_total: number;
  last_active_at: string | null;
  credit_balance: number;
  credits_used: number;
  charged_inr: number;
  actions: number;
  by_category: Record<UsageCategory, number>;
  provider_cost_inr: number;
  revenue_inr: number;
  lifetime_revenue_inr: number;
}

export interface UsagePlan {
  state: string;
  plan_code: string | null;
  plan_name: string | null;
  price_inr: number | null;
  duration_days: number | null;
  seats: number | null;
  started_at: string | null;
  expires_at: string | null;
  grace_ends_at: string | null;
  read_only_ends_at: string | null;
  auto_renew: boolean;
  next_plan_name: string | null;
  next_plan_starts_at: string | null;
  next_plan_seats: number | null;
  on_trial: boolean;
  trial_days: number | null;
  trial_credits: number | null;
  agreement_reference: string | null;
}

export interface UsagePerson {
  user_id: string | null;
  name: string;
  email: string | null;
  role: string | null;
  is_active: boolean;
  team: string | null;
  last_active_at: string | null;
  credits: number;
  charged_inr: number;
  actions: number;
  /** Things this person ran themselves. */
  direct_credits: number;
  /** Work done for them in the background: their calls' transcription and analysis, their coaching. */
  automatic_credits: number;
  first_used_at: string | null;
  last_used_at: string | null;
  features: { feature: string; credits: number; actions: number }[];
}

export interface UsagePurchase {
  id: string;
  at: string | null;
  type: string;
  description: string | null;
  plan_name: string | null;
  seats: number | null;
  credits_granted: number | null;
  list_amount_inr: number | null;
  discount_inr: number;
  coupon_code: string | null;
  amount_inr: number;
  gst_inr: number;
  total_inr: number;
  status: string;
  gateway: string | null;
  invoice_number: string | null;
}

export interface UsageClientDetail {
  period_days: number;
  start: string;
  end: string;
  org: { id: string; name: string; status: string; industry: string | null; admin_email: string };
  plan: UsagePlan;
  wallet: {
    balance: number;
    low_balance_threshold: number;
    lifetime_granted: number;
    lifetime_burned: number;
    last_topup_at: string | null;
  };
  users_active: number;
  users_total: number;
  totals: {
    credits_used: number;
    charged_inr: number;
    actions: number;
    provider_cost_inr: number;
    unbilled_cost_inr: number;
    provider_requests: number;
    failed_requests: number;
    revenue_inr: number;
    lifetime_revenue_inr: number;
  };
  daily: {
    date: string;
    ai: number;
    transcription: number;
    storage: number;
    credits: number;
    charged_inr: number;
    provider_cost_inr: number;
  }[];
  by_feature: UsageFeatureRow[];
  users: UsagePerson[];
  purchases: UsagePurchase[];
}

export interface UsageUserDetail {
  period_days: number;
  user: { id: string; name: string; email: string; role: string; is_active: boolean };
  daily: {
    date: string;
    credits: number;
    charged_inr: number;
    actions: number;
    direct_credits: number;
    automatic_credits: number;
  }[];
  by_feature: (UsageFeatureRow & { first_at: string | null; last_at: string | null })[];
}

export const usageApi = {
  overview: (days: UsageDays) => apiClient.get<UsageOverview>(`/api/admin/usage/overview?days=${days}`),
  clients: (days: UsageDays) =>
    apiClient.get<{ period_days: number; items: UsageClientRow[] }>(`/api/admin/usage/clients?days=${days}`),
  client: (orgId: string, days: UsageDays) =>
    apiClient.get<UsageClientDetail>(`/api/admin/usage/clients/${orgId}?days=${days}`),
  user: (orgId: string, userId: string, days: UsageDays) =>
    apiClient.get<UsageUserDetail>(`/api/admin/usage/clients/${orgId}/users/${userId}?days=${days}`),
};
