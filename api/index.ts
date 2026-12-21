import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRequest } from '../src/app';

type VercelIncoming = IncomingMessage & {
  body?: unknown;
};

async function readBodyBuffer(req: VercelIncoming): Promise<Buffer | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');
    return Buffer.from(JSON.stringify(req.body), 'utf8');
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

export async function nodeHandler(
  req: VercelIncoming,
  res: ServerResponse
): Promise<void> {
  const proto =
    (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() ||
    'http';
  const host =
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
    req.headers.host ||
    'localhost';

  const rawUrl = new URL(req.url || '/', `${proto}://${host}`);
  const rewrittenPath = rawUrl.searchParams.get('__path');
  if (rewrittenPath !== null) {
    rawUrl.searchParams.delete('__path');
    const qIdx = rewrittenPath.indexOf('?');
    const cleanPath = qIdx === -1 ? rewrittenPath : rewrittenPath.slice(0, qIdx);
    if (qIdx !== -1) {
      const extra = new URLSearchParams(rewrittenPath.slice(qIdx + 1));
      extra.forEach((v, k) => {
        if (!rawUrl.searchParams.has(k)) rawUrl.searchParams.set(k, v);
      });
    }
    rawUrl.pathname = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  }

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else {
      headers.set(k, v);
    }
  }

  const bodyBuf = await readBodyBuffer(req);
  const webReq = new Request(rawUrl.toString(), {
    method: req.method || 'GET',
    headers,
    body: bodyBuf ? new Uint8Array(bodyBuf) : undefined,
  });

  const webRes = await handleRequest(webReq);

  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') {
      const existing = res.getHeader('Set-Cookie');
      if (Array.isArray(existing)) {
        res.setHeader('Set-Cookie', [...existing, value]);
      } else if (existing) {
        res.setHeader('Set-Cookie', [String(existing), value]);
      } else {
        res.setHeader('Set-Cookie', value);
      }
    } else {
      res.setHeader(key, value);
    }
  });

  const buf = Buffer.from(await webRes.arrayBuffer());
  res.end(buf);
}

export default nodeHandler;
