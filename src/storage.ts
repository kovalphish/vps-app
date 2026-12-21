import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  AccessLogRow,
  AppSettings,
  DeviceRow,
  InviteLinkRow,
  UpstreamTrafficInfo,
  UserRow,
  UserWithDevices,
} from './types';

export function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

interface UpstreamCacheData {
  body: string;
  isJson: boolean;
  serverCount: number;
  traffic: UpstreamTrafficInfo | null;
  fetchedAt: number;
}

interface LocalDbSchema {
  seqUser: number;
  seqDevice: number;
  seqLog: number;
  seqInvite?: number;
  settings: Partial<AppSettings>;
  users: Record<string, UserRow>;
  devices: Record<string, DeviceRow>;
  invites?: Record<string, InviteLinkRow>;
  logs: AccessLogRow[];
  cache: UpstreamCacheData | null;
}

function getRedisCreds(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (url && token) return { url: url.replace(/\/+$/, ''), token };
  return null;
}

export function getStorageMode(): 'redis' | 'local-file' | 'vercel-unconfigured' {
  if (getRedisCreds()) return 'redis';
  if (process.env.VERCEL === '1') return 'vercel-unconfigured';
  return 'local-file';
}

function defaultSettings(): AppSettings {
  return {
    upstream_url: '',
    upstream_user_agent: 'Happ/2.0',
    upstream_fixed_hwid: '',
    brand_name: process.env.DEFAULT_BRAND_NAME || 'PrivateVPN',
    support_url: '',
    update_interval_hours: 1,
    hide_settings: true,
    force_hwid: true,
    require_hwid_global: false,
    wipe_on_revoke: true,
    cache_ttl_seconds: 60,
    traffic_mode: 'alius',
    default_traffic_gb: 0,
  };
}

// ============================================================================
// Upstash / Vercel KV REST helpers (zero external dependencies)
// ============================================================================

async function redisCmd<T = unknown>(...args: (string | number)[]): Promise<T> {
  const creds = getRedisCreds();
  if (!creds) throw new Error('REDIS_NOT_CONFIGURED');

  const resp = await fetch(creds.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${creds.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    result?: T;
    error?: string;
  };
  if (!resp.ok || data.error) {
    throw new Error(data.error || `Redis HTTP ${resp.status}`);
  }
  return data.result as T;
}

const K_SETTINGS = 'ap:settings';
const K_USERS = 'ap:users';
const K_TOKENS = 'ap:tokens';
const K_DEVICES = 'ap:devices';
const K_INVITES = 'ap:invites';
const K_INVITE_CODES = 'ap:invite_codes';
const K_LOGS = 'ap:logs';
const K_CACHE = 'ap:upstream_cache';
const K_SEQ_USER = 'ap:seq:user';
const K_SEQ_DEV = 'ap:seq:device';
const K_SEQ_LOG = 'ap:seq:log';
const K_SEQ_INVITE = 'ap:seq:invite';

function parseHashValues<T>(raw: Record<string, string> | string[] | null): T[] {
  if (!raw) return [];
  const out: T[] = [];
  if (Array.isArray(raw)) {
    for (let i = 1; i < raw.length; i += 2) {
      try {
        out.push(JSON.parse(raw[i]) as T);
      } catch {}
    }
  } else {
    for (const v of Object.values(raw)) {
      try {
        out.push(JSON.parse(v) as T);
      } catch {}
    }
  }
  return out;
}

// ============================================================================
// Local JSON file fallback
// ============================================================================

function localDbPath(): string {
  return process.env.LOCAL_DB_PATH || join(process.cwd(), '.local-db.json');
}

function readLocalDb(): LocalDbSchema {
  const file = localDbPath();
  if (!existsSync(file)) {
    return {
      seqUser: 0,
      seqDevice: 0,
      seqLog: 0,
      seqInvite: 0,
      settings: {},
      users: {},
      devices: {},
      invites: {},
      logs: [],
      cache: null,
    };
  }
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as LocalDbSchema;
    if (!parsed.invites) parsed.invites = {};
    if (typeof parsed.seqInvite !== 'number') parsed.seqInvite = 0;
    return parsed;
  } catch {
    return {
      seqUser: 0,
      seqDevice: 0,
      seqLog: 0,
      seqInvite: 0,
      settings: {},
      users: {},
      devices: {},
      invites: {},
      logs: [],
      cache: null,
    };
  }
}

function writeLocalDb(db: LocalDbSchema): void {
  writeFileSync(localDbPath(), JSON.stringify(db, null, 2), 'utf8');
}

// ============================================================================
// Settings & Cache
// ============================================================================

export async function getSettings(): Promise<AppSettings> {
  const base = defaultSettings();
  const mode = getStorageMode();
  if (mode === 'redis') {
    const raw = await redisCmd<string | null>('GET', K_SETTINGS);
    if (!raw) return base;
    try {
      return { ...base, ...(JSON.parse(raw) as Partial<AppSettings>) };
    } catch {
      return base;
    }
  }
  if (mode === 'vercel-unconfigured') return base;
  const db = readLocalDb();
  return { ...base, ...db.settings };
}

export async function saveSettings(updates: Partial<AppSettings>): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'vercel-unconfigured') {
    throw new Error(
      'База данных не подключена! В панели Vercel открой вкладку Storage → Create Database → Upstash Redis и подключи к проекту.'
    );
  }
  const current = await getSettings();
  const merged: AppSettings = { ...current, ...updates };
  if (mode === 'redis') {
    await redisCmd('SET', K_SETTINGS, JSON.stringify(merged));
    return;
  }
  const db = readLocalDb();
  db.settings = merged;
  writeLocalDb(db);
}

export async function clearUpstreamCache(): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    await redisCmd('DEL', K_CACHE);
    return;
  }
  if (mode === 'vercel-unconfigured') return;
  const db = readLocalDb();
  db.cache = null;
  writeLocalDb(db);
}

export async function getUpstreamCache(): Promise<UpstreamCacheData | null> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const raw = await redisCmd<string | null>('GET', K_CACHE);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UpstreamCacheData;
    } catch {
      return null;
    }
  }
  if (mode === 'vercel-unconfigured') return null;
  return readLocalDb().cache;
}

export async function setUpstreamCache(
  body: string,
  isJson: boolean,
  serverCount: number,
  traffic: UpstreamTrafficInfo | null,
  ttlSeconds: number
): Promise<void> {
  const payload: UpstreamCacheData = {
    body,
    isJson,
    serverCount,
    traffic,
    fetchedAt: nowSec(),
  };
  const mode = getStorageMode();
  if (mode === 'redis') {
    if (ttlSeconds > 0) {
      await redisCmd('SET', K_CACHE, JSON.stringify(payload), 'EX', ttlSeconds);
    } else {
      await redisCmd('SET', K_CACHE, JSON.stringify(payload));
    }
    return;
  }
  if (mode === 'vercel-unconfigured') return;
  const db = readLocalDb();
  db.cache = payload;
  writeLocalDb(db);
}

// ============================================================================
// Invite Links (Shared Links that mint per-user unique tokens)
// ============================================================================

export async function listInviteLinks(): Promise<InviteLinkRow[]> {
  const mode = getStorageMode();
  let items: InviteLinkRow[] = [];
  if (mode === 'redis') {
    const raw = await redisCmd<Record<string, string> | string[] | null>(
      'HGETALL',
      K_INVITES
    );
    items = parseHashValues<InviteLinkRow>(raw);
  } else if (mode === 'local-file') {
    items = Object.values(readLocalDb().invites || {});
  }
  return items.sort((a, b) => b.created_at - a.created_at);
}

export async function getInviteById(id: number): Promise<InviteLinkRow | null> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const raw = await redisCmd<string | null>('HGET', K_INVITES, String(id));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as InviteLinkRow;
    } catch {
      return null;
    }
  }
  if (mode === 'vercel-unconfigured') return null;
  return readLocalDb().invites?.[String(id)] || null;
}

export async function getInviteByCode(code: string): Promise<InviteLinkRow | null> {
  const normalized = code.trim().toLowerCase();
  const mode = getStorageMode();
  if (mode === 'redis') {
    const id = await redisCmd<string | null>('HGET', K_INVITE_CODES, normalized);
    if (!id) return null;
    return getInviteById(Number(id));
  }
  if (mode === 'vercel-unconfigured') return null;
  const invites = Object.values(readLocalDb().invites || {});
  return invites.find((i) => i.code.toLowerCase() === normalized) || null;
}

export async function createInviteLink(
  input: Omit<InviteLinkRow, 'id' | 'used_count' | 'created_at'>
): Promise<InviteLinkRow> {
  const mode = getStorageMode();
  if (mode === 'vercel-unconfigured') {
    throw new Error(
      'База данных не подключена! Подключи Upstash Redis в Vercel → Storage.'
    );
  }
  const normalizedCode = input.code.trim().toLowerCase();
  const dup = await getInviteByCode(normalizedCode);
  if (dup) {
    throw new Error(`Код ссылки "${normalizedCode}" уже занят`);
  }

  const ts = nowSec();
  if (mode === 'redis') {
    const id = await redisCmd<number>('INCR', K_SEQ_INVITE);
    const row: InviteLinkRow = {
      ...input,
      id,
      code: normalizedCode,
      used_count: 0,
      created_at: ts,
    };
    await Promise.all([
      redisCmd('HSET', K_INVITES, String(id), JSON.stringify(row)),
      redisCmd('HSET', K_INVITE_CODES, normalizedCode, String(id)),
    ]);
    return row;
  }

  const db = readLocalDb();
  db.seqInvite = (db.seqInvite || 0) + 1;
  if (!db.invites) db.invites = {};
  const row: InviteLinkRow = {
    ...input,
    id: db.seqInvite,
    code: normalizedCode,
    used_count: 0,
    created_at: ts,
  };
  db.invites[String(row.id)] = row;
  writeLocalDb(db);
  return row;
}

export async function updateInviteLink(
  id: number,
  patch: Partial<InviteLinkRow>
): Promise<InviteLinkRow | null> {
  const existing = await getInviteById(id);
  if (!existing) return null;
  const updated: InviteLinkRow = { ...existing, ...patch, id };

  const mode = getStorageMode();
  if (mode === 'redis') {
    await redisCmd('HSET', K_INVITES, String(id), JSON.stringify(updated));
    return updated;
  }
  const db = readLocalDb();
  if (!db.invites) db.invites = {};
  db.invites[String(id)] = updated;
  writeLocalDb(db);
  return updated;
}

export async function deleteInviteLink(id: number): Promise<void> {
  const existing = await getInviteById(id);
  if (!existing) return;
  const mode = getStorageMode();
  if (mode === 'redis') {
    await Promise.all([
      redisCmd('HDEL', K_INVITES, String(id)),
      redisCmd('HDEL', K_INVITE_CODES, existing.code.toLowerCase()),
    ]);
    return;
  }
  const db = readLocalDb();
  if (db.invites) delete db.invites[String(id)];
  writeLocalDb(db);
}

// ============================================================================
// Users & Devices
// ============================================================================

export async function listUsersWithDevices(): Promise<UserWithDevices[]> {
  const mode = getStorageMode();
  let users: UserRow[] = [];
  let devices: DeviceRow[] = [];

  if (mode === 'redis') {
    const [rawUsers, rawDevs] = await Promise.all([
      redisCmd<Record<string, string> | string[] | null>('HGETALL', K_USERS),
      redisCmd<Record<string, string> | string[] | null>('HGETALL', K_DEVICES),
    ]);
    users = parseHashValues<UserRow>(rawUsers);
    devices = parseHashValues<DeviceRow>(rawDevs);
  } else if (mode === 'local-file') {
    const db = readLocalDb();
    users = Object.values(db.users);
    devices = Object.values(db.devices);
  }

  users.sort((a, b) => b.created_at - a.created_at);
  devices.sort((a, b) => b.last_seen_at - a.last_seen_at);

  const devMap = new Map<number, DeviceRow[]>();
  for (const d of devices) {
    const arr = devMap.get(d.user_id) || [];
    arr.push(d);
    devMap.set(d.user_id, arr);
  }

  const now = nowSec();
  return users.map((u) => {
    const userDevices = devMap.get(u.id) || [];
    return {
      ...u,
      devices: userDevices,
      device_count: userDevices.length,
      is_expired: u.expires_at !== null && u.expires_at <= now,
    };
  });
}

export async function getUserById(userId: number): Promise<UserRow | null> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const raw = await redisCmd<string | null>('HGET', K_USERS, String(userId));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserRow;
    } catch {
      return null;
    }
  }
  if (mode === 'vercel-unconfigured') return null;
  return readLocalDb().users[String(userId)] || null;
}

export async function getUserByToken(token: string): Promise<UserRow | null> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const userId = await redisCmd<string | null>('HGET', K_TOKENS, token);
    if (!userId) return null;
    return getUserById(Number(userId));
  }
  if (mode === 'vercel-unconfigured') return null;
  const db = readLocalDb();
  return Object.values(db.users).find((u) => u.token === token) || null;
}

/** Find an existing user created from a specific invite link that already owns this HWID */
export async function findUserByInviteAndHwid(
  inviteId: number,
  hwid: string
): Promise<UserRow | null> {
  const all = await listUsersWithDevices();
  for (const u of all) {
    if (u.invite_id === inviteId && u.devices.some((d) => d.hwid === hwid)) {
      return u;
    }
  }
  return null;
}

export async function createUser(
  input: Omit<UserRow, 'id' | 'created_at' | 'last_seen_at' | 'last_ip' | 'request_count'>
): Promise<UserRow> {
  const mode = getStorageMode();
  if (mode === 'vercel-unconfigured') {
    throw new Error(
      'База данных не подключена! Подключи Upstash Redis в Vercel → Storage.'
    );
  }

  const ts = nowSec();
  if (mode === 'redis') {
    const id = await redisCmd<number>('INCR', K_SEQ_USER);
    const user: UserRow = {
      ...input,
      id,
      created_at: ts,
      last_seen_at: null,
      last_ip: '',
      last_geo: '',
      request_count: 0,
    };
    await Promise.all([
      redisCmd('HSET', K_USERS, String(id), JSON.stringify(user)),
      redisCmd('HSET', K_TOKENS, user.token, String(id)),
    ]);
    return user;
  }

  const db = readLocalDb();
  db.seqUser += 1;
  const user: UserRow = {
    ...input,
    id: db.seqUser,
    created_at: ts,
    last_seen_at: null,
    last_ip: '',
    last_geo: '',
    request_count: 0,
  };
  db.users[String(user.id)] = user;
  writeLocalDb(db);
  return user;
}

export async function updateUser(
  userId: number,
  patch: Partial<UserRow>
): Promise<UserRow | null> {
  const existing = await getUserById(userId);
  if (!existing) return null;

  const updated: UserRow = { ...existing, ...patch, id: userId };
  const mode = getStorageMode();

  if (mode === 'redis') {
    const ops: Promise<unknown>[] = [
      redisCmd('HSET', K_USERS, String(userId), JSON.stringify(updated)),
    ];
    if (patch.token && patch.token !== existing.token) {
      ops.push(redisCmd('HDEL', K_TOKENS, existing.token));
      ops.push(redisCmd('HSET', K_TOKENS, patch.token, String(userId)));
    }
    await Promise.all(ops);
    return updated;
  }

  const db = readLocalDb();
  db.users[String(userId)] = updated;
  writeLocalDb(db);
  return updated;
}

export async function deleteUser(userId: number): Promise<void> {
  const existing = await getUserById(userId);
  if (!existing) return;

  const mode = getStorageMode();
  if (mode === 'redis') {
    const devices = await getUserDevices(userId);
    const ops: Promise<unknown>[] = [
      redisCmd('HDEL', K_USERS, String(userId)),
      redisCmd('HDEL', K_TOKENS, existing.token),
    ];
    for (const d of devices) {
      ops.push(redisCmd('HDEL', K_DEVICES, String(d.id)));
    }
    await Promise.all(ops);
  } else {
    const db = readLocalDb();
    delete db.users[String(userId)];
    for (const [k, d] of Object.entries(db.devices)) {
      if (d.user_id === userId) delete db.devices[k];
    }
    writeLocalDb(db);
  }

  // Free up invite slot if this user was created via an invite link
  if (existing.invite_id) {
    const inv = await getInviteById(existing.invite_id);
    if (inv && inv.used_count > 0) {
      await updateInviteLink(inv.id, { used_count: inv.used_count - 1 });
    }
  }
}

export async function getUserDevices(userId: number): Promise<DeviceRow[]> {
  const mode = getStorageMode();
  let all: DeviceRow[] = [];
  if (mode === 'redis') {
    const raw = await redisCmd<Record<string, string> | string[] | null>(
      'HGETALL',
      K_DEVICES
    );
    all = parseHashValues<DeviceRow>(raw);
  } else if (mode === 'local-file') {
    all = Object.values(readLocalDb().devices);
  }
  return all
    .filter((d) => d.user_id === userId)
    .sort((a, b) => b.last_seen_at - a.last_seen_at);
}

export async function deleteDeviceById(deviceId: number): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    await redisCmd('HDEL', K_DEVICES, String(deviceId));
    return;
  }
  if (mode === 'vercel-unconfigured') return;
  const db = readLocalDb();
  delete db.devices[String(deviceId)];
  writeLocalDb(db);
}

export async function deleteUserDevices(userId: number): Promise<void> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const devices = await getUserDevices(userId);
    await Promise.all(
      devices.map((d) => redisCmd('HDEL', K_DEVICES, String(d.id)))
    );
    return;
  }
  if (mode === 'vercel-unconfigured') return;
  const db = readLocalDb();
  for (const [k, d] of Object.entries(db.devices)) {
    if (d.user_id === userId) delete db.devices[k];
  }
  writeLocalDb(db);
}

export interface DeviceCheckInput {
  userId: number;
  maxDevices: number;
  hwid: string;
  deviceModel: string;
  deviceOs: string;
  osVersion: string;
  appUa: string;
  ip: string;
  geo: string;
}

export async function checkAndRegisterDevice(
  input: DeviceCheckInput
): Promise<{ allowed: boolean; currentCount: number }> {
  const ts = nowSec();
  const userDevices = await getUserDevices(input.userId);
  const existing = userDevices.find((d) => d.hwid === input.hwid);

  const mode = getStorageMode();
  if (existing) {
    const updated: DeviceRow = {
      ...existing,
      device_model: input.deviceModel || existing.device_model,
      device_os: input.deviceOs || existing.device_os,
      os_version: input.osVersion || existing.os_version,
      app_ua: input.appUa || existing.app_ua,
      last_seen_at: ts,
      last_ip: input.ip || existing.last_ip,
      geo: input.geo || existing.geo || '',
    };
    if (mode === 'redis') {
      await redisCmd('HSET', K_DEVICES, String(updated.id), JSON.stringify(updated));
    } else if (mode === 'local-file') {
      const db = readLocalDb();
      db.devices[String(updated.id)] = updated;
      writeLocalDb(db);
    }
    return { allowed: true, currentCount: userDevices.length };
  }

  if (input.maxDevices > 0 && userDevices.length >= input.maxDevices) {
    return { allowed: false, currentCount: userDevices.length };
  }

  if (mode === 'redis') {
    const id = await redisCmd<number>('INCR', K_SEQ_DEV);
    const dev: DeviceRow = {
      id,
      user_id: input.userId,
      hwid: input.hwid,
      device_model: input.deviceModel,
      device_os: input.deviceOs,
      os_version: input.osVersion,
      app_ua: input.appUa,
      first_seen_at: ts,
      last_seen_at: ts,
      last_ip: input.ip,
      geo: input.geo,
    };
    await redisCmd('HSET', K_DEVICES, String(id), JSON.stringify(dev));
    return { allowed: true, currentCount: userDevices.length + 1 };
  }

  if (mode === 'local-file') {
    const db = readLocalDb();
    db.seqDevice += 1;
    const dev: DeviceRow = {
      id: db.seqDevice,
      user_id: input.userId,
      hwid: input.hwid,
      device_model: input.deviceModel,
      device_os: input.deviceOs,
      os_version: input.osVersion,
      app_ua: input.appUa,
      first_seen_at: ts,
      last_seen_at: ts,
      last_ip: input.ip,
      geo: input.geo,
    };
    db.devices[String(dev.id)] = dev;
    writeLocalDb(db);
  }

  return { allowed: true, currentCount: userDevices.length + 1 };
}

export async function touchUserAccess(
  userId: number,
  ip: string,
  geo: string
): Promise<void> {
  const existing = await getUserById(userId);
  if (!existing) return;
  await updateUser(userId, {
    last_seen_at: nowSec(),
    last_ip: ip || existing.last_ip,
    last_geo: geo || existing.last_geo || '',
    request_count: existing.request_count + 1,
  });
}

export async function recordAccessLog(
  entry: Omit<AccessLogRow, 'id' | 'created_at'>
): Promise<void> {
  const ts = nowSec();
  const mode = getStorageMode();
  if (mode === 'vercel-unconfigured') return;

  if (mode === 'redis') {
    const id = await redisCmd<number>('INCR', K_SEQ_LOG);
    const row: AccessLogRow = {
      ...entry,
      id,
      token: entry.token.slice(0, 12),
      hwid: entry.hwid.slice(0, 64),
      device_info: entry.device_info.slice(0, 120),
      user_agent: entry.user_agent.slice(0, 180),
      ip: entry.ip.slice(0, 64),
      geo: (entry.geo || '').slice(0, 80),
      created_at: ts,
    };
    await Promise.all([
      redisCmd('LPUSH', K_LOGS, JSON.stringify(row)),
      redisCmd('LTRIM', K_LOGS, 0, 149),
    ]);
    return;
  }

  const db = readLocalDb();
  db.seqLog += 1;
  db.logs.unshift({
    ...entry,
    id: db.seqLog,
    token: entry.token.slice(0, 12),
    hwid: entry.hwid.slice(0, 64),
    device_info: entry.device_info.slice(0, 120),
    user_agent: entry.user_agent.slice(0, 180),
    ip: entry.ip.slice(0, 64),
    geo: (entry.geo || '').slice(0, 80),
    created_at: ts,
  });
  if (db.logs.length > 150) db.logs.length = 150;
  writeLocalDb(db);
}

export async function listAccessLogs(limit = 100): Promise<AccessLogRow[]> {
  const mode = getStorageMode();
  if (mode === 'redis') {
    const raw = await redisCmd<string[] | null>('LRANGE', K_LOGS, 0, limit - 1);
    if (!Array.isArray(raw)) return [];
    const out: AccessLogRow[] = [];
    for (const item of raw) {
      try {
        out.push(JSON.parse(item) as AccessLogRow);
      } catch {}
    }
    return out;
  }
  if (mode === 'local-file') {
    return readLocalDb().logs.slice(0, limit);
  }
  return [];
}
