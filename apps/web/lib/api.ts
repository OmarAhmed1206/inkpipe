export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8001";

export interface ApiUser {
  id: string;
  email: string;
  email_verified: boolean;
  full_name: string;
  plan: "free" | "pro" | "team";
  team_id: string | null;
  team_role: "owner" | "member" | null;
  billing_provider?: string | null;
  daily_runs_count?: number;
}

export interface ApiUsageLimits {
  plan: "free" | "pro" | "team";
  max_files_per_batch: number;
  max_daily_runs: number | null;
  runs_used_today: number;
  remaining_runs_today: number | null;
  max_cloud_recipes: number | null;
  team_seats: number;
}

export interface ApiPaymentProvider {
  id: "paypal" | "lemonsqueezy" | "paymob";
  name: string;
  methods: string[];
  regions: string;
  configured: boolean;
}

export interface ApiTeamMember {
  id: string;
  email: string;
  full_name: string;
  team_role: "owner" | "member" | null;
}

export interface ApiTeamInvite {
  id: string;
  email: string;
  status: "pending" | "accepted" | "revoked";
  created_at: string;
}

export interface ApiTeam {
  id: string;
  name: string;
  owner_id: string;
  max_seats: number;
  used_seats: number;
  members: ApiTeamMember[];
  pending_invites?: ApiTeamInvite[];
}

export interface ApiRecipe {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  nodes_json: Array<Record<string, unknown>>;
  is_public: boolean;
  is_team_shared: boolean;
  fork_count: number;
  run_count: number;
  owner_id: string | null;
  team_id: string | null;
}

const TOKEN_KEY = "inkpipe-token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = String(data.detail);
    } catch {
      // ignore parse error
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
