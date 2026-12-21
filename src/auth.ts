import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const COOKIE_NAME = 'ap_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function generateToken(byteLength = 18): string {
  return randomBytes(byteLength)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function hmacSign(secret: string, data: string): string {
  return createHmac('sha256', secret).update(data).digest('hex');
}

function constantTimeEqual(a: string, b: string): boolean {
  const ha = createHmac('sha256', 'cmp').update(a).digest();
  const hb = createHmac('sha256', 'cmp').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function getAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

export function getAdminUsername(): string {
  return (process.env.ADMIN_USERNAME || 'admin').trim();
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!secret) {
    throw new Error('ADMIN_PASSWORD is not configured');
  }
  return secret;
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const expectedPass = getAdminPassword();
  if (!expectedPass) return false;
  return (
    constantTimeEqual(username.trim(), getAdminUsername()) &&
    constantTimeEqual(password, expectedPass)
  );
}

export function createSessionCookie(username: string, isHttps: boolean): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${username}:${exp}`;
  const sig = hmacSign(getSessionSecret(), payload);
  const value = Buffer.from(`${payload}:${sig}`, 'utf8').toString('base64');
  const parts = [
    `${COOKIE_NAME}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(isHttps: boolean): string {
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

export function getAuthenticatedAdmin(request: Request): string | null {
  if (!getAdminPassword()) return null;
  const cookies = parseCookies(request.headers.get('Cookie'));
  const raw = cookies[COOKIE_NAME];
  if (!raw) return null;

  let decoded: string;
  try {
    decoded = Buffer.from(raw, 'base64').toString('utf8');
  } catch {
    return null;
  }

  const lastColon = decoded.lastIndexOf(':');
  if (lastColon === -1) return null;
  const payload = decoded.slice(0, lastColon);
  const sig = decoded.slice(lastColon + 1);

  const firstColon = payload.indexOf(':');
  if (firstColon === -1) return null;
  const username = payload.slice(0, firstColon);
  const exp = Number(payload.slice(firstColon + 1));
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return null;
  }

  const expectedSig = hmacSign(getSessionSecret(), payload);
  if (!constantTimeEqual(sig, expectedSig)) return null;
  return constantTimeEqual(username, getAdminUsername()) ? username : null;
}
