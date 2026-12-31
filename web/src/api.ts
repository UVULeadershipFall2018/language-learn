export type Activity = 'letters' | 'syllables' | 'tracing' | 'words' | 'spelling' | 'sentences' | 'gender';

export interface Child {
  id: number;
  name: string;
  avatar: string;
  createdAt: string;
  /** Money balance in cents (present on GET /api/children). */
  balanceCents?: number;
}

/** A family-wide entry in the money list: positive pays, negative costs. */
export interface MoneyItem {
  id: number;
  name: string;
  amountCents: number;
  sortOrder: number;
}

/** A phone/voice-assistant key; `key` is only present right after creation. */
export interface Device {
  id: number;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  key?: string;
}

export interface MoneyTx {
  id: number;
  amountCents: number;
  note: string;
  createdAt: string;
}

export interface AuthStatus {
  setupRequired: boolean;
  loggedIn: boolean;
  parentUnlocked: boolean;
  tts: boolean;
  /** Polly voice id, or 'device' for the built-in voice. */
  voice: string;
  voices: VoiceOption[];
}

export interface VoiceOption {
  id: string;
  label: string;
  gender: 'female' | 'male';
}

/** Level progress of a leveled activity (sentences): current level and perfect answers toward the next one. */
export interface LevelState {
  level: number;
  progress: number;
  toAdvance: number;
  max: number;
}

export interface Progress {
  child: { id: number; name: string; avatar: string };
  totals: Record<Activity, { attempts: number; correct: number; avgScore: number | null }>;
  recent: { activity: Activity; item: string; correct: boolean | null; score: number | null; createdAt: string }[];
  items: { activity: Activity; item: string; attempts: number; correctRate: number | null; avgScore: number | null }[];
  levels: Record<string, LevelState>;
  byLevel: { activity: Activity; level: number; attempts: number; correct: number }[];
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/api/auth/') && !url.startsWith('/api/parent/verify')) {
      onUnauthorized();
    }
    throw new ApiError(res.status, (data as { error?: string }).error ?? 'error');
  }
  return data as T;
}

export const api = {
  status: () => request<AuthStatus>('GET', '/api/auth/status'),
  setup: (password: string, pin: string) => request('POST', '/api/auth/setup', { password, pin }),
  login: (password: string) => request('POST', '/api/auth/login', { password }),
  logout: () => request('POST', '/api/auth/logout'),
  verifyPin: (pin: string) => request('POST', '/api/parent/verify', { pin }),
  lock: () => request('POST', '/api/parent/lock'),
  setVoice: (voice: string) => request<{ voice: string }>('PUT', '/api/settings/voice', { voice }),
  children: () => request<Child[]>('GET', '/api/children'),
  addChild: (name: string, avatar: string) => request<Child>('POST', '/api/children', { name, avatar }),
  updateChild: (id: number, patch: { name?: string; avatar?: string }) =>
    request<Child>('PATCH', `/api/children/${id}`, patch),
  deleteChild: (id: number) => request('DELETE', `/api/children/${id}`),
  progress: (id: number) => request<Progress>('GET', `/api/children/${id}/progress`),
  money: (id: number) => request<{ balanceCents: number; transactions: MoneyTx[] }>('GET', `/api/children/${id}/money`),
  addMoney: (id: number, amountCents: number, note: string, occurredAt?: string) =>
    request<{ transaction: MoneyTx; balanceCents: number }>('POST', `/api/children/${id}/money`, {
      amountCents,
      note,
      ...(occurredAt ? { occurredAt } : {}),
    }),
  devices: () => request<Device[]>('GET', '/api/devices'),
  addDevice: (name: string) => request<Device & { key: string }>('POST', '/api/devices', { name }),
  deleteDevice: (deviceId: number) => request<{ ok: true }>('DELETE', `/api/devices/${deviceId}`),
  moneyItems: () => request<MoneyItem[]>('GET', '/api/money-items'),
  addMoneyItem: (name: string, amountCents: number) => request<MoneyItem>('POST', '/api/money-items', { name, amountCents }),
  updateMoneyItem: (itemId: number, patch: { name?: string; amountCents?: number }) =>
    request<MoneyItem>('PATCH', `/api/money-items/${itemId}`, patch),
  deleteMoneyItem: (itemId: number) => request<{ ok: true }>('DELETE', `/api/money-items/${itemId}`),
  orderMoneyItems: (ids: number[]) => request<MoneyItem[]>('PUT', '/api/money-items/order', { ids }),
  deleteMoney: (id: number, txId: number) =>
    request<{ ok: true; balanceCents: number }>('DELETE', `/api/children/${id}/money/${txId}`),
  levels: (id: number) => request<Record<string, LevelState>>('GET', `/api/children/${id}/levels`),
  setLevel: (id: number, activity: string, level: number) =>
    request<LevelState>('PUT', `/api/children/${id}/levels/${activity}`, { level }),
  recordAttempt: (a: {
    childId: number;
    activity: Activity;
    item: string;
    correct?: boolean | null;
    score?: number | null;
    level?: number;
  }) => request<{ id: number; level?: LevelState & { leveledUp: boolean } }>('POST', '/api/attempts', a),
};

/** Fire-and-forget attempt logging: never breaks an activity. */
export function record(a: Parameters<typeof api.recordAttempt>[0]) {
  api.recordAttempt(a).catch((e) => console.warn('Could not record attempt', e));
}

/** Calls /api/voice the way a phone shortcut does (device key, no session cookie). */
export async function voiceCommand(key: string, text: string): Promise<{ ok: boolean; speech: string }> {
  const res = await fetch('/api/voice', {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ text }),
  });
  return res.json().catch(() => ({ ok: false, speech: 'No answer from the server.' }));
}
