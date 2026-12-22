import {
  clearSessionCookie,
  createSessionCookie,
  generateToken,
  getAdminPassword,
  getAdminUsername,
  getAuthenticatedAdmin,
  verifyAdminCredentials,
} from './auth';
import {
  checkAndRegisterDevice,
  clearUpstreamCache,
  createInviteLink,
  createUser,
  deleteDeviceById,
  deleteInviteLink,
  deleteUser,
  deleteUserDevices,
  findUserByInviteAndHwid,
  getInviteByCode,
  getSettings,
  getStorageMode,
  getUserById,
  getUserByToken,
  getUserDevices,
  listAccessLogs,
  listInviteLinks,
  listUsersWithDevices,
  nowSec,
  recordAccessLog,
  saveSettings,
  touchUserAccess,
  updateInviteLink,
  updateUser,
} from './storage';
import type { AppSettings, UserRow } from './types';
import { renderAdminPage } from './ui/adminPage';
import { renderFriendPage } from './ui/friendPage';
import { renderJoinPage } from './ui/joinPage';
import {
  buildClientHeaders,
  buildNoticeSubscriptionResponse,
  fetchUpstreamSubscription,
} from './upstream';

const VPN_CLIENT_UA_PATTERNS = [
  'happ',
  'incy',
  'hiddify',
  'v2ray',
  'streisand',
  'shadowrocket',
  'sing-box',
  'singbox',
  'clash',
  'nekobox',
  'nekoray',
  'karing',
  'v2box',
  'flclash',
  'loon',
  'stash',
  'surge',
  'quantumult',
  'foxray',
  'fair',
  'koala',
  'mihomo',
  'curl/',
  'wget/',
];

function isBrowserRequest(request: Request, url: URL): boolean {
  if (url.searchParams.get('raw') === '1') return false;
  if (request.headers.get('x-hwid') || request.headers.get('x-device-hwid')) {
    return false;
  }
  const ua = (request.headers.get('User-Agent') || '').toLowerCase();
  if (VPN_CLIENT_UA_PATTERNS.some((p) => ua.includes(p))) {
    return false;
  }
  const accept = (request.headers.get('Accept') || '').toLowerCase();
  return accept.includes('text/html') && ua.includes('mozilla/');
}

function getClientIp(request: Request): string {
  return (
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    ''
  );
}

function getClientGeo(request: Request): string {
  const country = (request.headers.get('x-vercel-ip-country') || '').trim();
  let city = (request.headers.get('x-vercel-ip-city') || '').trim();
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {}
  }
  return [country, city].filter(Boolean).join(', ');
}

function extractClientTelemetry(request: Request) {
  const ip = getClientIp(request);
  const geo = getClientGeo(request);
  const ua = request.headers.get('User-Agent') || '';
  const hwid = (
    request.headers.get('x-hwid') ||
    request.headers.get('x-device-hwid') ||
    ''
  ).trim();
  const deviceModel = (request.headers.get('x-device-model') || '').trim();
  const deviceOs = (request.headers.get('x-device-os') || '').trim();
  const osVersion = (request.headers.get('x-ver-os') || '').trim();
  const deviceInfo = [deviceModel, deviceOs, osVersion].filter(Boolean).join(' / ');
  return { ip, geo, ua, hwid, deviceModel, deviceOs, osVersion, deviceInfo };
}

function jsonResp(
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

function htmlResp(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

function generateClaimCode(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return String(n);
}

async function serveSubscriptionForUser(params: {
  request: Request;
  url: URL;
  settings: AppSettings;
  user: UserRow;
}): Promise<Response> {
  const { request, url, settings, user } = params;
  const tel = extractClientTelemetry(request);
  const now = nowSec();
  const canonicalSubUrl = `${url.origin}/sub/${user.token}`;

  if (user.status !== 'active') {
    await recordAccessLog({
      user_id: user.id,
      user_name: user.name,
      token: user.token,
      outcome: 'suspended',
      hwid: tel.hwid,
      device_info: tel.deviceInfo,
      user_agent: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    if (settings.wipe_on_revoke) {
      return buildNoticeSubscriptionResponse(
        settings,
        user,
        canonicalSubUrl,
        '⛔ Подписка отключена или ждёт одобрения',
        'Неактивна',
        true
      );
    }
    return new Response('Subscription suspended', { status: 403 });
  }

  if (user.expires_at !== null && user.expires_at <= now) {
    await recordAccessLog({
      user_id: user.id,
      user_name: user.name,
      token: user.token,
      outcome: 'expired',
      hwid: tel.hwid,
      device_info: tel.deviceInfo,
      user_agent: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    if (settings.wipe_on_revoke) {
      return buildNoticeSubscriptionResponse(
        settings,
        user,
        canonicalSubUrl,
        '⏰ Срок подписки истёк — продлите доступ',
        'Истекла',
        true
      );
    }
    return new Response('Subscription expired', { status: 403 });
  }

  const strictHwid = user.require_hwid === 1 || settings.require_hwid_global;
  if (tel.hwid) {
    const check = await checkAndRegisterDevice({
      userId: user.id,
      maxDevices: user.max_devices,
      hwid: tel.hwid,
      deviceModel: tel.deviceModel,
      deviceOs: tel.deviceOs,
      osVersion: tel.osVersion,
      appUa: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    if (!check.allowed) {
      const blockedDetail = [
        tel.deviceInfo || 'Неизвестное устр.',
        tel.ip ? `IP: ${tel.ip}` : '',
        tel.geo ? `(${tel.geo})` : '',
        `HWID: ${tel.hwid.slice(0, 12)}…`,
      ]
        .filter(Boolean)
        .join(' · ');

      await Promise.all([
        updateUser(user.id, {
          blocked_attempts: (user.blocked_attempts || 0) + 1,
          last_blocked_info: blockedDetail,
          last_blocked_at: now,
        }),
        recordAccessLog({
          user_id: user.id,
          user_name: user.name,
          token: user.token,
          outcome: 'device_limit',
          hwid: tel.hwid,
          device_info: tel.deviceInfo,
          user_agent: tel.ua,
          ip: tel.ip,
          geo: tel.geo,
        }),
      ]);
      if (settings.wipe_on_revoke) {
        return buildNoticeSubscriptionResponse(
          settings,
          user,
          canonicalSubUrl,
          `🚫 Лимит устройств исчерпан (${check.currentCount}/${user.max_devices})`,
          'Лимит устройств',
          false
        );
      }
      return new Response('Device limit reached', { status: 403 });
    }
  } else if (strictHwid) {
    await recordAccessLog({
      user_id: user.id,
      user_name: user.name,
      token: user.token,
      outcome: 'hwid_required',
      hwid: '',
      device_info: tel.deviceInfo,
      user_agent: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    if (settings.wipe_on_revoke) {
      return buildNoticeSubscriptionResponse(
        settings,
        user,
        canonicalSubUrl,
        '🔒 Используйте приложение Happ с включённым HWID',
        'Нужен HWID',
        false
      );
    }
    return new Response('HWID header required', { status: 403 });
  }

  try {
    const upstream = await fetchUpstreamSubscription(settings, false);
    const headers = buildClientHeaders(settings, user, canonicalSubUrl, {
      isJson: upstream.isJson,
      upstreamTraffic: upstream.traffic,
    });

    // Auto-enrich placeholder "#4821" name with actual device model on first Happ connect
    const modelLabel = tel.deviceModel || tel.deviceOs;
    if (modelLabel && /^#\d{4}$/.test(user.name.trim())) {
      await updateUser(user.id, { name: `${user.name.trim()} · ${modelLabel}` });
    }

    await Promise.all([
      touchUserAccess(user.id, tel.ip, tel.geo),
      recordAccessLog({
        user_id: user.id,
        user_name: user.name,
        token: user.token,
        outcome: 'ok',
        hwid: tel.hwid,
        device_info: tel.deviceInfo,
        user_agent: tel.ua,
        ip: tel.ip,
        geo: tel.geo,
      }),
    ]);

    return new Response(upstream.body, { status: 200, headers });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNKNOWN';
    await recordAccessLog({
      user_id: user.id,
      user_name: user.name,
      token: user.token,
      outcome: 'upstream_error',
      hwid: tel.hwid,
      device_info: msg,
      user_agent: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    return new Response('Service temporarily unavailable', { status: 502 });
  }
}

async function handleSubscription(
  request: Request,
  url: URL,
  token: string
): Promise<Response> {
  const settings = await getSettings();
  const user = await getUserByToken(token);
  const tel = extractClientTelemetry(request);
  const now = nowSec();
  const canonicalSubUrl = `${url.origin}/sub/${token}`;

  if (isBrowserRequest(request, url)) {
    if (!user) {
      return htmlResp(
        `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Подписка не найдена</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0f19;color:#e2e8f0;font-family:system-ui,sans-serif;padding:20px;text-align:center}.box{max-width:380px;background:#131a2a;border:1px solid rgba(255,255,255,.08);padding:26px;border-radius:18px}</style></head><body><div class="box"><h2 style="margin-top:0">Подписка не найдена</h2><p style="color:#94a3b8;font-size:14px">Ссылка недействительна или была перевыпущена. Запросите новую ссылку у владельца.</p></div></body></html>`,
        404
      );
    }
    const devices = await getUserDevices(user.id);
    return htmlResp(
      renderFriendPage({
        settings,
        user,
        deviceCount: devices.length,
        subUrl: canonicalSubUrl,
        now,
      })
    );
  }

  if (!user) {
    await recordAccessLog({
      user_id: null,
      user_name: '',
      token,
      outcome: 'not_found',
      hwid: tel.hwid,
      device_info: tel.deviceInfo,
      user_agent: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    return new Response('Subscription not found', { status: 404 });
  }

  return serveSubscriptionForUser({ request, url, settings, user });
}

async function handleJoinRoute(
  request: Request,
  url: URL,
  code: string
): Promise<Response> {
  const settings = await getSettings();
  const invite = await getInviteByCode(code);

  if (!invite) {
    if (isBrowserRequest(request, url)) {
      return htmlResp(
        `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ссылка не найдена</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0f19;color:#e2e8f0;font-family:system-ui,sans-serif;padding:20px;text-align:center}.box{max-width:380px;background:#131a2a;border:1px solid rgba(255,255,255,.08);padding:26px;border-radius:18px}</style></head><body><div class="box"><h2 style="margin-top:0">Приглашение не найдено</h2><p style="color:#94a3b8;font-size:14px">Общая ссылка недействительна или удалена.</p></div></body></html>`,
        404
      );
    }
    return new Response('Invite not found', { status: 404 });
  }

  // Browser -> render instant-claim page (passes optional ?n=Name / ?for=Name)
  if (isBrowserRequest(request, url)) {
    const presetName = (
      url.searchParams.get('n') ||
      url.searchParams.get('for') ||
      url.searchParams.get('u') ||
      ''
    )
      .trim()
      .slice(0, 60);
    return htmlResp(renderJoinPage({ settings, invite, presetName }));
  }

  // Direct VPN client (e.g. Happ) hitting /join/:code -> auto-bind per HWID!
  const tel = extractClientTelemetry(request);
  if (!tel.hwid) {
    const dummyUser: UserRow = {
      id: 0,
      name: invite.label,
      note: '',
      token: code,
      status: 'active',
      expires_at: null,
      max_devices: 1,
      require_hwid: 0,
      profile_title: settings.brand_name,
      created_at: nowSec(),
      last_seen_at: null,
      last_ip: '',
      request_count: 0,
    };
    return buildNoticeSubscriptionResponse(
      settings,
      dummyUser,
      `${url.origin}/join/${invite.code}`,
      '🌐 Откройте эту ссылку в браузере, чтобы получить личный ключ',
      'Откройте в браузере',
      false
    );
  }

  // Check if this HWID already claimed a profile via this invite
  let user = await findUserByInviteAndHwid(invite.id, tel.hwid);
  if (!user) {
    if (
      !invite.enabled ||
      (invite.max_uses > 0 && invite.used_count >= invite.max_uses)
    ) {
      return new Response('Invite closed or limit reached', { status: 403 });
    }
    const claimCode = generateClaimCode();
    const autoName =
      [tel.deviceModel, tel.deviceOs].filter(Boolean).join(' · ')
        ? `#${claimCode} · ${[tel.deviceModel, tel.deviceOs].filter(Boolean).join(' · ')}`
        : `#${claimCode}`;
    const expiresAt =
      invite.default_days > 0 ? nowSec() + invite.default_days * 86400 : null;

    user = await createUser({
      name: autoName,
      note: `Общая ссылка «${invite.label}»`,
      token: generateToken(18),
      status: invite.auto_approve ? 'active' : 'suspended',
      expires_at: expiresAt,
      max_devices: invite.max_devices_per_user,
      require_hwid: invite.require_hwid,
      profile_title: '',
      invite_id: invite.id,
      invite_label: invite.label,
      claim_code: claimCode,
    });
    await updateInviteLink(invite.id, { used_count: invite.used_count + 1 });
    await checkAndRegisterDevice({
      userId: user.id,
      maxDevices: user.max_devices,
      hwid: tel.hwid,
      deviceModel: tel.deviceModel,
      deviceOs: tel.deviceOs,
      osVersion: tel.osVersion,
      appUa: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    await recordAccessLog({
      user_id: user.id,
      user_name: user.name,
      token: user.token,
      outcome: 'invite_claimed',
      hwid: tel.hwid,
      device_info: tel.deviceInfo || `Общая ссылка: ${invite.label}`,
      user_agent: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
  }

  return serveSubscriptionForUser({ request, url, settings, user });
}

async function handleJoinClaimApi(
  request: Request,
  code: string
): Promise<Response> {
  const invite = await getInviteByCode(code);
  if (!invite) {
    return jsonResp({ error: 'Приглашение не найдено' }, 404);
  }
  if (!invite.enabled) {
    return jsonResp({ error: 'Эта общая ссылка отключена владельцем' }, 403);
  }
  if (invite.max_uses > 0 && invite.used_count >= invite.max_uses) {
    return jsonResp({ error: 'Лимит активаций по этой ссылке исчерпан' }, 403);
  }

  const body = (await request.json().catch(() => ({}))) as { name?: string };
  const rawName = (body.name || '').trim().slice(0, 60);
  const claimCode = generateClaimCode();
  const name = rawName || `#${claimCode}`;

  const tel = extractClientTelemetry(request);
  const expiresAt =
    invite.default_days > 0 ? nowSec() + invite.default_days * 86400 : null;

  try {
    const user = await createUser({
      name,
      note: `Общая ссылка «${invite.label}»`,
      token: generateToken(18),
      status: invite.auto_approve ? 'active' : 'suspended',
      expires_at: expiresAt,
      max_devices: invite.max_devices_per_user,
      require_hwid: invite.require_hwid,
      profile_title: '',
      invite_id: invite.id,
      invite_label: invite.label,
      claim_code: claimCode,
    });
    await updateInviteLink(invite.id, { used_count: invite.used_count + 1 });
    await recordAccessLog({
      user_id: user.id,
      user_name: user.name,
      token: user.token,
      outcome: 'invite_claimed',
      hwid: '',
      device_info: `Код #${claimCode} · ${invite.label}`,
      user_agent: tel.ua,
      ip: tel.ip,
      geo: tel.geo,
    });
    return jsonResp({ ok: true, token: user.token, claim_code: claimCode }, 201);
  } catch (err) {
    return jsonResp(
      { error: err instanceof Error ? err.message : 'Ошибка создания ссылки' },
      500
    );
  }
}

async function handleAdminApi(request: Request, url: URL): Promise<Response> {
  const path = url.pathname;
  const method = request.method;
  const isHttps = url.protocol === 'https:';

  if (path === '/api/admin/login' && method === 'POST') {
    if (!getAdminPassword()) {
      return jsonResp(
        { error: 'Задай переменную ADMIN_PASSWORD в настройках Vercel!' },
        500
      );
    }
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      password?: string;
    };
    if (!verifyAdminCredentials(body.username || '', body.password || '')) {
      return jsonResp({ error: 'Неверный логин или пароль' }, 401);
    }
    const cookie = createSessionCookie(
      body.username || getAdminUsername(),
      isHttps
    );
    return jsonResp({ ok: true }, 200, { 'Set-Cookie': cookie });
  }

  if (path === '/api/admin/logout' && method === 'POST') {
    return jsonResp({ ok: true }, 200, {
      'Set-Cookie': clearSessionCookie(isHttps),
    });
  }

  const admin = getAuthenticatedAdmin(request);
  if (!admin) {
    return jsonResp({ error: 'Unauthorized' }, 401);
  }

  if (path === '/api/admin/me' && method === 'GET') {
    return jsonResp({ username: admin, storageMode: getStorageMode() });
  }

  if (path === '/api/admin/dashboard' && method === 'GET') {
    const [users, settings, logs, invites] = await Promise.all([
      listUsersWithDevices(),
      getSettings(),
      listAccessLogs(150),
      listInviteLinks(),
    ]);

    const blockedByUser = new Map<
      number,
      { count: number; latest: (typeof logs)[number] }
    >();
    for (const l of logs) {
      if (l.outcome !== 'device_limit' || !l.user_id) continue;
      const cur = blockedByUser.get(l.user_id);
      if (!cur) {
        blockedByUser.set(l.user_id, { count: 1, latest: l });
      } else {
        cur.count += 1;
      }
    }

    const enrichedUsers = users.map((u) => {
      const fromLogs = blockedByUser.get(u.id);
      if (!fromLogs) return u;
      const recorded = u.blocked_attempts || 0;
      if (recorded >= fromLogs.count && u.last_blocked_info) return u;
      const latest = fromLogs.latest;
      const detail =
        u.last_blocked_info ||
        [
          latest.device_info || 'Неизвестное устр.',
          latest.ip ? `IP: ${latest.ip}` : '',
          latest.geo ? `(${latest.geo})` : '',
          latest.hwid ? `HWID: ${latest.hwid.slice(0, 12)}…` : '',
        ]
          .filter(Boolean)
          .join(' · ');
      return {
        ...u,
        blocked_attempts: Math.max(recorded, fromLogs.count),
        last_blocked_info: detail,
        last_blocked_at: u.last_blocked_at || latest.created_at,
      };
    });

    return jsonResp({
      users: enrichedUsers,
      settings,
      logs: logs.slice(0, 100),
      invites,
      storageMode: getStorageMode(),
    });
  }

  if (path === '/api/admin/logs' && method === 'GET') {
    const logs = await listAccessLogs(100);
    return jsonResp({ logs });
  }

  // Invites CRUD
  if (path === '/api/admin/invites' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      label?: string;
      code?: string;
      default_days?: number;
      max_devices_per_user?: number;
      max_uses?: number;
      auto_approve?: boolean;
      require_hwid?: number;
    };
    const label = (body.label || '').trim() || 'Общая ссылка';
    const rawCode = (body.code || '').trim().toLowerCase();
    if (rawCode && !/^[a-z0-9_-]{3,40}$/.test(rawCode)) {
      return jsonResp(
        { error: 'Код ссылки: только латинские буквы, цифры, - и _ (от 3 символов)' },
        400
      );
    }
    const code = rawCode || generateToken(6).toLowerCase();

    try {
      const created = await createInviteLink({
        code,
        label,
        enabled: true,
        default_days: Math.max(0, Math.floor(Number(body.default_days ?? 30))),
        max_devices_per_user: Math.max(
          0,
          Math.floor(Number(body.max_devices_per_user ?? 1))
        ),
        max_uses: Math.max(0, Math.floor(Number(body.max_uses ?? 0))),
        auto_approve: body.auto_approve !== false,
        require_hwid: body.require_hwid ? 1 : 0,
      });
      return jsonResp({ ok: true, invite: created }, 201);
    } catch (err) {
      return jsonResp(
        { error: err instanceof Error ? err.message : 'Ошибка создания ссылки' },
        400
      );
    }
  }

  const inviteMatch = path.match(/^\/api\/admin\/invites\/(\d+)$/);
  if (inviteMatch) {
    const inviteId = Number(inviteMatch[1]);
    if (method === 'PATCH') {
      const body = (await request.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      const patch: Record<string, unknown> = {};
      if (typeof body.label === 'string' && body.label.trim()) {
        patch.label = body.label.trim();
      }
      if ('enabled' in body) patch.enabled = !!body.enabled;
      if ('auto_approve' in body) patch.auto_approve = !!body.auto_approve;
      if ('default_days' in body) {
        patch.default_days = Math.max(0, Math.floor(Number(body.default_days)));
      }
      if ('max_devices_per_user' in body) {
        patch.max_devices_per_user = Math.max(
          0,
          Math.floor(Number(body.max_devices_per_user))
        );
      }
      if ('max_uses' in body) {
        patch.max_uses = Math.max(0, Math.floor(Number(body.max_uses)));
      }
      const updated = await updateInviteLink(inviteId, patch);
      if (!updated) return jsonResp({ error: 'Ссылка не найдена' }, 404);
      return jsonResp({ ok: true, invite: updated });
    }
    if (method === 'DELETE') {
      await deleteInviteLink(inviteId);
      return jsonResp({ ok: true });
    }
  }

  // Users CRUD
  if (path === '/api/admin/users' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      note?: string;
      status?: string;
      expires_at?: number | null;
      max_devices?: number;
      traffic_limit_gb?: number;
      require_hwid?: number;
      profile_title?: string;
    };
    const name = (body.name || '').trim();
    if (!name) return jsonResp({ error: 'Укажите имя друга' }, 400);

    try {
      const user = await createUser({
        name,
        note: (body.note || '').trim(),
        token: generateToken(18),
        status: body.status === 'suspended' ? 'suspended' : 'active',
        expires_at:
          body.expires_at === null || body.expires_at === undefined
            ? null
            : Math.floor(Number(body.expires_at)),
        max_devices: Math.max(0, Math.floor(Number(body.max_devices ?? 1))),
        traffic_limit_gb: Math.max(0, Math.floor(Number(body.traffic_limit_gb ?? 0))),
        require_hwid: body.require_hwid ? 1 : 0,
        profile_title: (body.profile_title || '').trim(),
      });
      return jsonResp({ ok: true, id: user.id, token: user.token }, 201);
    } catch (err) {
      return jsonResp(
        { error: err instanceof Error ? err.message : 'Ошибка создания' },
        500
      );
    }
  }

  const userMatch = path.match(/^\/api\/admin\/users\/(\d+)(\/([a-z-]+))?$/);
  if (userMatch) {
    const userId = Number(userMatch[1]);
    const action = userMatch[3] || '';

    if (!action && method === 'PATCH') {
      const existing = await getUserById(userId);
      if (!existing) return jsonResp({ error: 'Пользователь не найден' }, 404);

      const body = (await request.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      await updateUser(userId, {
        name:
          typeof body.name === 'string' && body.name.trim()
            ? body.name.trim()
            : existing.name,
        note:
          typeof body.note === 'string' ? body.note.trim() : existing.note,
        status:
          body.status === 'active' || body.status === 'suspended'
            ? body.status
            : existing.status,
        expires_at:
          'expires_at' in body
            ? body.expires_at === null
              ? null
              : Math.floor(Number(body.expires_at))
            : existing.expires_at,
        max_devices:
          'max_devices' in body
            ? Math.max(0, Math.floor(Number(body.max_devices)))
            : existing.max_devices,
        traffic_limit_gb:
          'traffic_limit_gb' in body
            ? Math.max(0, Math.floor(Number(body.traffic_limit_gb)))
            : existing.traffic_limit_gb || 0,
        require_hwid:
          'require_hwid' in body
            ? body.require_hwid
              ? 1
              : 0
            : existing.require_hwid,
        profile_title:
          typeof body.profile_title === 'string'
            ? body.profile_title.trim()
            : existing.profile_title,
      });
      return jsonResp({ ok: true });
    }

    if (!action && method === 'DELETE') {
      await deleteUser(userId);
      return jsonResp({ ok: true });
    }

    if (action === 'rotate-token' && method === 'POST') {
      const newToken = generateToken(18);
      const updated = await updateUser(userId, { token: newToken });
      if (!updated) return jsonResp({ error: 'Пользователь не найден' }, 404);
      return jsonResp({ ok: true, token: newToken });
    }

    if (action === 'extend' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        days?: number;
      };
      const days = Math.max(1, Math.min(3650, Number(body.days || 30)));
      const existing = await getUserById(userId);
      if (!existing) return jsonResp({ error: 'Пользователь не найден' }, 404);
      const base = Math.max(nowSec(), existing.expires_at || 0);
      const nextExp = base + days * 86400;
      await updateUser(userId, { expires_at: nextExp, status: 'active' });
      return jsonResp({ ok: true, expires_at: nextExp });
    }

    if (action === 'devices' && method === 'DELETE') {
      await deleteUserDevices(userId);
      return jsonResp({ ok: true });
    }
  }

  const devMatch = path.match(/^\/api\/admin\/devices\/(\d+)$/);
  if (devMatch && method === 'DELETE') {
    await deleteDeviceById(Number(devMatch[1]));
    return jsonResp({ ok: true });
  }

  if (path === '/api/admin/settings' && method === 'PUT') {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const updates: Record<string, unknown> = {};

    if (typeof body.upstream_url === 'string') {
      const rawUrl = body.upstream_url.trim();
      if (rawUrl && !/^https?:\/\//i.test(rawUrl)) {
        return jsonResp(
          { error: 'Ссылка Alius должна начинаться с http:// или https://' },
          400
        );
      }
      updates.upstream_url = rawUrl;
    }
    if (typeof body.brand_name === 'string') {
      updates.brand_name = body.brand_name.trim() || 'PrivateVPN';
    }
    if (typeof body.support_url === 'string') {
      const sup = body.support_url.trim();
      if (sup && !/^https?:\/\//i.test(sup)) {
        return jsonResp(
          {
            error:
              'Ссылка поддержки должна начинаться с https:// (например https://t.me/твой_ник) или оставь поле пустым',
          },
          400
        );
      }
      updates.support_url = sup;
    }
    if (typeof body.upstream_user_agent === 'string') {
      updates.upstream_user_agent = body.upstream_user_agent.trim() || 'Happ/2.0';
    }
    if (typeof body.upstream_fixed_hwid === 'string') {
      updates.upstream_fixed_hwid = body.upstream_fixed_hwid.trim();
    }
    if ('update_interval_hours' in body) {
      updates.update_interval_hours = Math.max(
        1,
        Math.min(168, Number(body.update_interval_hours) || 1)
      );
    }
    if ('cache_ttl_seconds' in body) {
      updates.cache_ttl_seconds = Math.max(
        0,
        Math.min(3600, Number(body.cache_ttl_seconds) || 0)
      );
    }
    if ('hide_settings' in body) updates.hide_settings = !!body.hide_settings;
    if ('force_hwid' in body) updates.force_hwid = !!body.force_hwid;
    if ('wipe_on_revoke' in body) updates.wipe_on_revoke = !!body.wipe_on_revoke;
    if ('require_hwid_global' in body) {
      updates.require_hwid_global = !!body.require_hwid_global;
    }
    if (
      body.traffic_mode === 'alius' ||
      body.traffic_mode === 'custom' ||
      body.traffic_mode === 'hide'
    ) {
      updates.traffic_mode = body.traffic_mode;
    }
    if ('default_traffic_gb' in body) {
      updates.default_traffic_gb = Math.max(
        0,
        Math.floor(Number(body.default_traffic_gb) || 0)
      );
    }

    try {
      await saveSettings(updates);
      await clearUpstreamCache();
      return jsonResp({ ok: true });
    } catch (err) {
      return jsonResp(
        { error: err instanceof Error ? err.message : 'Ошибка сохранения' },
        500
      );
    }
  }

  if (path === '/api/admin/upstream/test' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as {
      upstream_url?: string;
      upstream_user_agent?: string;
    };
    const settings = await getSettings();
    const testUrl = (body.upstream_url || settings.upstream_url || '').trim();
    const testUa = (
      body.upstream_user_agent ||
      settings.upstream_user_agent ||
      'Happ/2.0'
    ).trim();
    if (!testUrl || !/^https?:\/\//i.test(testUrl)) {
      return jsonResp(
        { error: 'Сначала вставьте корректную http/https ссылку Alius' },
        400
      );
    }
    try {
      const res = await fetchUpstreamSubscription(
        {
          ...settings,
          upstream_url: testUrl,
          upstream_user_agent: testUa,
          cache_ttl_seconds: 0,
        },
        true
      );
      return jsonResp({
        ok: true,
        serverCount: res.serverCount,
        isJson: res.isJson,
        bodyLength: res.body.length,
        traffic: res.traffic,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка запроса';
      return jsonResp({ error: `Не удалось получить подписку: ${msg}` }, 502);
    }
  }

  if (path === '/api/admin/upstream/clear-cache' && method === 'POST') {
    await clearUpstreamCache();
    return jsonResp({ ok: true });
  }

  return jsonResp({ error: 'Not found' }, 404);
}

export async function handleRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  // Individual friend subscription link: /sub/:token or /s/:token
  const subMatch = path.match(/^\/(?:sub|s)\/([A-Za-z0-9_-]{6,128})\/?$/);
  if (subMatch && (request.method === 'GET' || request.method === 'HEAD')) {
    return handleSubscription(request, url, subMatch[1]);
  }

  // Lightweight status polling endpoint for friend page auto-unlock
  const subStatusMatch = path.match(
    /^\/api\/sub\/([A-Za-z0-9_-]{6,128})\/status\/?$/
  );
  if (subStatusMatch && request.method === 'GET') {
    const u = await getUserByToken(subStatusMatch[1]);
    if (!u) return jsonResp({ found: false, active: false }, 404);
    const expired = u.expires_at !== null && u.expires_at <= nowSec();
    const active = u.status === 'active' && !expired;
    return jsonResp({
      found: true,
      active,
      status: u.status,
      is_expired: expired,
    });
  }

  // Shared invite link: /join/:code or /i/:code
  const joinMatch = path.match(/^\/(?:join|i)\/([A-Za-z0-9_-]{3,64})\/?$/);
  if (joinMatch && (request.method === 'GET' || request.method === 'HEAD')) {
    return handleJoinRoute(request, url, joinMatch[1]);
  }

  // Claim personal link from shared invite page
  const claimMatch = path.match(/^\/api\/join\/([A-Za-z0-9_-]{3,64})\/?$/);
  if (claimMatch && request.method === 'POST') {
    return handleJoinClaimApi(request, claimMatch[1]);
  }

  // Validate previously saved token in browser for a shared invite
  const checkMatch = path.match(/^\/api\/join\/([A-Za-z0-9_-]{3,64})\/check\/?$/);
  if (checkMatch && request.method === 'GET') {
    const tok = (url.searchParams.get('token') || '').trim();
    if (!tok) return jsonResp({ valid: false });
    const u = await getUserByToken(tok);
    if (!u) return jsonResp({ valid: false });
    return jsonResp({
      valid: true,
      name: u.name,
      status: u.status,
      is_expired: u.expires_at !== null && u.expires_at <= nowSec(),
    });
  }

  if (path === '/admin' || path === '/admin/') {
    const settings = await getSettings().catch(() => null);
    return htmlResp(
      renderAdminPage(
        settings?.brand_name || process.env.DEFAULT_BRAND_NAME || 'PrivateVPN'
      )
    );
  }

  if (path.startsWith('/api/admin/')) {
    return handleAdminApi(request, url);
  }

  if (path === '/' || path === '') {
    return new Response('OK', {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return new Response('Not Found', { status: 404 });
}
