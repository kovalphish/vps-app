import { getUpstreamCache, nowSec, setUpstreamCache } from './storage';
import type {
  AppSettings,
  UpstreamFetchResult,
  UpstreamTrafficInfo,
  UserRow,
} from './types';

const BYTES_PER_GB = 1024 * 1024 * 1024;

const PROXY_SCHEMES = [
  'vless://',
  'vmess://',
  'trojan://',
  'ss://',
  'ssr://',
  'hy2://',
  'hysteria://',
  'hysteria2://',
  'tuic://',
  'wireguard://',
  'wg://',
  'socks://',
  'socks5://',
  'http://',
  'https://',
];

const STRIP_COMMENT_PREFIXES = [
  '#profile-title:',
  '#profile-web-page-url:',
  '#support-url:',
  '#subscription-userinfo:',
  '#profile-update-interval:',
  '#announce:',
  '#announce-url:',
  '#refill-date:',
];

export function utf8ToBase64(str: string): string {
  return Buffer.from(str, 'utf8').toString('base64');
}

function tryDecodeBase64Utf8(raw: string): string | null {
  const compact = raw.replace(/\s+/g, '');
  if (!compact || compact.length < 12) return null;
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(compact)) return null;
  try {
    const std = compact.replace(/-/g, '+').replace(/_/g, '/');
    const pad = std.length % 4 === 0 ? '' : '='.repeat(4 - (std.length % 4));
    return Buffer.from(std + pad, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

function parseSubscriptionUserinfo(raw: string | null): UpstreamTrafficInfo | null {
  if (!raw) return null;
  const map: Record<string, number> = {};
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim().toLowerCase();
    const v = Number(part.slice(eq + 1).trim());
    if (k && Number.isFinite(v) && v >= 0) {
      map[k] = Math.floor(v);
    }
  }
  if (!('total' in map) && !('download' in map) && !('upload' in map)) {
    return null;
  }
  return {
    upload: map.upload || 0,
    download: map.download || 0,
    total: map.total || 0,
  };
}

function isProxyUriLine(line: string): boolean {
  const lower = line.toLowerCase();
  return PROXY_SCHEMES.some((p) => lower.startsWith(p));
}

function sanitizeUpstreamBody(rawText: string): {
  body: string;
  isJson: boolean;
  serverCount: number;
  bodyUserinfo: UpstreamTrafficInfo | null;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { body: '', isJson: false, serverCount: 0, bodyUserinfo: null };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      let count = 0;
      if (Array.isArray(parsed?.outbounds)) {
        count = parsed.outbounds.filter(
          (o: { type?: string }) =>
            o &&
            o.type &&
            !['direct', 'block', 'dns', 'selector', 'urltest'].includes(o.type)
        ).length;
      }
      return { body: trimmed, isJson: true, serverCount: count, bodyUserinfo: null };
    } catch {}
  }

  let plain = trimmed;
  const looksPlain = trimmed
    .split(/\r?\n/)
    .some((l) => isProxyUriLine(l.trim()));

  if (!looksPlain) {
    const decoded = tryDecodeBase64Utf8(trimmed);
    if (decoded && decoded.split(/\r?\n/).some((l) => isProxyUriLine(l.trim()))) {
      plain = decoded;
    }
  }

  const lines = plain.split(/\r?\n/);
  const kept: string[] = [];
  let serverCount = 0;
  let bodyUserinfo: UpstreamTrafficInfo | null = null;

  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    const lower = t.toLowerCase();
    if (lower.startsWith('#subscription-userinfo:')) {
      bodyUserinfo = parseSubscriptionUserinfo(t.slice('#subscription-userinfo:'.length));
      continue;
    }
    if (STRIP_COMMENT_PREFIXES.some((p) => lower.startsWith(p))) {
      continue;
    }
    if (isProxyUriLine(t)) {
      serverCount++;
      kept.push(t);
    } else if (!t.startsWith('#')) {
      kept.push(t);
    }
  }

  if (kept.length === 0) {
    return { body: trimmed, isJson: false, serverCount: 0, bodyUserinfo };
  }

  return {
    body: utf8ToBase64(kept.join('\n')),
    isJson: false,
    serverCount,
    bodyUserinfo,
  };
}

function toSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    return new URL(trimmed).href;
  } catch {
    return null;
  }
}

function toByteString(raw: string, fallback = ''): string {
  const ascii = raw.replace(/[^\x20-\x7E]/g, '').trim();
  return ascii || fallback;
}

export async function fetchUpstreamSubscription(
  settings: AppSettings,
  forceRefresh = false
): Promise<UpstreamFetchResult> {
  if (!settings.upstream_url) {
    throw new Error('UPSTREAM_NOT_CONFIGURED');
  }

  const now = nowSec();
  if (!forceRefresh && settings.cache_ttl_seconds > 0) {
    const cached = await getUpstreamCache();
    if (cached && now - cached.fetchedAt < settings.cache_ttl_seconds) {
      return {
        body: cached.body,
        isJson: cached.isJson,
        serverCount: cached.serverCount,
        traffic: cached.traffic ?? null,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
      };
    }
  }

  const headers = new Headers();
  headers.set(
    'User-Agent',
    toByteString(settings.upstream_user_agent || 'Happ/2.0', 'Happ/2.0')
  );
  headers.set('Accept', '*/*');
  const safeHwid = toByteString(settings.upstream_fixed_hwid || '');
  if (safeHwid) {
    headers.set('x-hwid', safeHwid);
  }

  const resp = await fetch(settings.upstream_url, {
    method: 'GET',
    headers,
    redirect: 'follow',
  });

  if (!resp.ok) {
    throw new Error(`UPSTREAM_HTTP_${resp.status}`);
  }

  const headerTraffic = parseSubscriptionUserinfo(
    resp.headers.get('subscription-userinfo')
  );
  const rawText = await resp.text();
  const sanitized = sanitizeUpstreamBody(rawText);
  const traffic = headerTraffic || sanitized.bodyUserinfo;

  if (settings.cache_ttl_seconds > 0 && sanitized.body) {
    await setUpstreamCache(
      sanitized.body,
      sanitized.isJson,
      sanitized.serverCount,
      traffic,
      settings.cache_ttl_seconds
    );
  }

  return {
    body: sanitized.body,
    isJson: sanitized.isJson,
    serverCount: sanitized.serverCount,
    traffic,
    fetchedAt: now,
    fromCache: false,
  };
}

function buildUserinfoHeaderValue(
  settings: AppSettings,
  user: UserRow,
  upstreamTraffic: UpstreamTrafficInfo | null,
  expiredOverride: boolean
): string | null {
  const expireVal = expiredOverride
    ? 1
    : user.expires_at !== null
      ? user.expires_at
      : 0;

  if (expiredOverride) {
    return `upload=0; download=0; total=1; expire=1`;
  }

  const userGb = Number(user.traffic_limit_gb || 0);
  const defaultGb = Number(settings.default_traffic_gb || 0);

  // Per-user explicit GB limit always wins
  if (userGb > 0) {
    const totalBytes = Math.round(userGb * BYTES_PER_GB);
    const parts = [`upload=0`, `download=0`, `total=${totalBytes}`];
    if (expireVal > 0) parts.push(`expire=${expireVal}`);
    return parts.join('; ');
  }

  const mode = settings.traffic_mode || 'alius';

  if (mode === 'custom' && defaultGb > 0) {
    const totalBytes = Math.round(defaultGb * BYTES_PER_GB);
    const parts = [`upload=0`, `download=0`, `total=${totalBytes}`];
    if (expireVal > 0) parts.push(`expire=${expireVal}`);
    return parts.join('; ');
  }

  if (mode === 'alius' && upstreamTraffic && upstreamTraffic.total > 0) {
    const parts = [
      `upload=${upstreamTraffic.upload}`,
      `download=${upstreamTraffic.download}`,
      `total=${upstreamTraffic.total}`,
    ];
    if (expireVal > 0) parts.push(`expire=${expireVal}`);
    return parts.join('; ');
  }

  if (mode === 'alius' && defaultGb > 0) {
    const totalBytes = Math.round(defaultGb * BYTES_PER_GB);
    const parts = [`upload=0`, `download=0`, `total=${totalBytes}`];
    if (expireVal > 0) parts.push(`expire=${expireVal}`);
    return parts.join('; ');
  }

  // Hide traffic / fallback when no finite limit is known:
  // Send ONLY expire (no total=0), so Happ does not display misleading "∞ GB"
  if (expireVal > 0) {
    return `expire=${expireVal}`;
  }
  return null;
}

export function buildClientHeaders(
  settings: AppSettings,
  user: UserRow,
  subUrl: string,
  options?: {
    titleSuffix?: string;
    announce?: string;
    expiredOverride?: boolean;
    isJson?: boolean;
    upstreamTraffic?: UpstreamTrafficInfo | null;
  }
): Headers {
  const headers = new Headers();
  const baseTitle = user.profile_title.trim() || settings.brand_name || 'PrivateVPN';
  const title = options?.titleSuffix
    ? `${baseTitle} (${options.titleSuffix})`
    : baseTitle;

  headers.set(
    'Content-Type',
    options?.isJson
      ? 'application/json; charset=utf-8'
      : 'text/plain; charset=utf-8'
  );
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  headers.set('Profile-Title', `base64:${utf8ToBase64(title)}`);
  headers.set('Profile-Update-Interval', String(settings.update_interval_hours));

  const safeWebUrl = toSafeHttpUrl(subUrl);
  if (safeWebUrl) {
    headers.set('Profile-Web-Page-Url', safeWebUrl);
  }

  const safeSupportUrl = toSafeHttpUrl(settings.support_url);
  if (safeSupportUrl) {
    headers.set('Support-Url', safeSupportUrl);
  }

  const userinfo = buildUserinfoHeaderValue(
    settings,
    user,
    options?.upstreamTraffic ?? null,
    !!options?.expiredOverride
  );
  if (userinfo) {
    headers.set('Subscription-Userinfo', userinfo);
  }

  if (settings.hide_settings) {
    headers.set('hide-settings', '1');
  }
  if (settings.force_hwid) {
    headers.set('subscription-always-hwid-enable', '1');
  }
  if (options?.announce) {
    headers.set('announce', `base64:${utf8ToBase64(options.announce)}`);
  }

  return headers;
}

export function buildNoticeSubscriptionResponse(
  settings: AppSettings,
  user: UserRow,
  subUrl: string,
  reasonLabel: string,
  statusTitle: string,
  expiredOverride: boolean
): Response {
  const dummyNode = `vless://00000000-0000-0000-0000-000000000000@127.0.0.1:1?encryption=none&type=tcp#${encodeURIComponent(
    reasonLabel
  )}`;
  const body = utf8ToBase64(dummyNode);
  const headers = buildClientHeaders(settings, user, subUrl, {
    titleSuffix: statusTitle,
    announce: reasonLabel,
    expiredOverride,
  });
  return new Response(body, { status: 200, headers });
}
