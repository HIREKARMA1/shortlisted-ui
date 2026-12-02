import { api } from '@/lib/api';

const TTL_MS = 45_000;

type DashboardPayload = Record<string, unknown>;

let inflight: Promise<DashboardPayload> | null = null;
let cached: { at: number; data: DashboardPayload } | null = null;

export function invalidateStudentDashboard() {
  cached = null;
  inflight = null;
}

export async function fetchStudentDashboard(options?: {
  force?: boolean;
}): Promise<DashboardPayload> {
  const force = Boolean(options?.force);
  const now = Date.now();
  if (!force && cached && now - cached.at < TTL_MS) {
    return cached.data;
  }
  if (!force && inflight) {
    return inflight;
  }

  inflight = api
    .getDashboardUncached()
    .then((data) => {
      const payload = (data || {}) as DashboardPayload;
      cached = { at: Date.now(), data: payload };
      return payload;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}
