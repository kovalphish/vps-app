import type { AppSettings, UserRow } from '../types';
import { generateQrSvg } from './qr';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateRu(ts: number | null): string {
  if (!ts) return 'Бессрочно';
  return new Date(ts * 1000).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatRemaining(ts: number | null, now: number): string {
  if (!ts) return 'Без ограничения срока';
  const diff = ts - now;
  if (diff <= 0) return 'Срок действия истёк';
  const days = Math.ceil(diff / 86400);
  if (days === 1) return 'Остался 1 день';
  if (days >= 2 && days <= 4) return `Осталось ${days} дня`;
  return `Осталось ${days} дн.`;
}

export function renderFriendPage(params: {
  settings: AppSettings;
  user: UserRow;
  deviceCount: number;
  subUrl: string;
  now: number;
}): string {
  const { settings, user, deviceCount, subUrl, now } = params;
  const brand = user.profile_title.trim() || settings.brand_name || 'PrivateVPN';
  const isExpired = user.expires_at !== null && user.expires_at <= now;
  const isSuspended = user.status !== 'active';
  const isActive = !isExpired && !isSuspended;

  const statusText = isSuspended
    ? 'Отключена'
    : isExpired
      ? 'Истекла'
      : 'Активна';
  const statusColor = isActive ? '#30D158' : isExpired ? '#FF9F0A' : '#FF453A';

  const devicesText =
    user.max_devices > 0
      ? `${deviceCount} / ${user.max_devices}`
      : `${deviceCount}`;

  const happLink = `happ://add/${subUrl}`;
  const incyLink = `incy://add/${subUrl}`;
  const qrSvg = generateQrSvg(subUrl);

  const claimCode = user.claim_code ? `#${user.claim_code}` : '';
  const displayHeading =
    user.claim_code && /^#\d{4}/.test(user.name.trim())
      ? `Доступ ${claimCode}`
      : user.name;

  const supportUrlTrimmed = settings.support_url.trim();
  const supportBlock = /^https?:\/\//i.test(supportUrlTrimmed)
    ? `<a class="support-btn" href="${esc(supportUrlTrimmed)}" target="_blank" rel="noopener">Поддержка и продление</a>`
    : '';

  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${esc(brand)}</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  :root {
    --bg: #000000;
    --card: #16171A;
    --card-2: #1F2126;
    --card-hover: #272A30;
    --border: rgba(255, 255, 255, 0.08);
    --text: #FFFFFF;
    --muted: #8E929B;
    --blue: #0075EB;
    --ease: cubic-bezier(0.22, 1, 0.36, 1);
  }
  body {
    margin: 0;
    min-height: 100vh;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Inter, Roboto, sans-serif;
    font-size: 15px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
  }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(18px) scale(0.985); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes pulseDot {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.35); opacity: 0.7; }
  }

  .shell {
    width: 100%;
    max-width: 420px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 22px;
    animation: fadeUp 0.55s var(--ease) both;
  }
  .card:nth-child(2) { animation-delay: 0.07s; }
  .card:nth-child(3) { animation-delay: 0.14s; }

  .top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .brand {
    font-size: 14px;
    font-weight: 600;
    color: var(--muted);
    letter-spacing: -0.01em;
  }
  .pill-status {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 12px;
    border-radius: 999px;
    background: var(--card-2);
    font-size: 12px;
    font-weight: 600;
    color: var(--text);
  }
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${statusColor};
    ${isActive ? 'animation: pulseDot 2.4s ease-in-out infinite;' : ''}
  }

  .hero-name {
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.03em;
    margin: 14px 0 4px;
  }
  .hero-sub {
    font-size: 14px;
    color: var(--muted);
  }

  .code-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 10px;
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(0, 117, 235, 0.16);
    color: #58A6FF;
    border: none;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    transition: transform 0.18s var(--ease), background 0.18s;
  }
  .code-chip:hover { background: rgba(0, 117, 235, 0.25); transform: translateY(-1px); }
  .code-chip:active { transform: scale(0.96); }

  .tiles {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-top: 20px;
  }
  .tile {
    background: var(--card-2);
    border-radius: 16px;
    padding: 14px 16px;
    transition: transform 0.25s var(--ease), background 0.2s;
  }
  .tile:hover { transform: translateY(-2px); background: var(--card-hover); }
  .tile-k { font-size: 12px; color: var(--muted); }
  .tile-v {
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.02em;
    margin-top: 4px;
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 20px;
  }
  .btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    height: 50px;
    border-radius: 999px;
    border: none;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
    text-decoration: none;
    cursor: pointer;
    transition: transform 0.2s var(--ease), background 0.18s ease, opacity 0.18s;
  }
  .btn:hover { transform: translateY(-1px); }
  .btn:active { transform: scale(0.97); }
  .btn-primary { background: #FFFFFF; color: #000000; }
  .btn-primary:hover { background: #EDEDEF; }
  .btn-secondary { background: var(--card-2); color: #FFFFFF; }
  .btn-secondary:hover { background: var(--card-hover); }
  .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

  .alert {
    margin-top: 18px;
    background: rgba(255, 69, 58, 0.12);
    border: 1px solid rgba(255, 69, 58, 0.28);
    color: #FF8A80;
    border-radius: 16px;
    padding: 14px 16px;
    font-size: 14px;
  }

  .wait-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 12px;
    font-size: 13px;
    color: var(--muted);
  }
  .mini-spin {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid var(--card-2);
    border-top-color: var(--blue);
    animation: spin 0.8s linear infinite;
    flex-shrink: 0;
  }
  @keyframes spin { to { transform: rotate(360deg); } }

  .qr-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .qr-frame {
    background: #FFFFFF;
    padding: 12px;
    border-radius: 18px;
    line-height: 0;
    transition: transform 0.3s var(--ease);
  }
  .qr-frame:hover { transform: scale(1.03); }
  .qr-frame svg { width: 172px; height: 172px; display: block; }
  .qr-label { font-size: 13px; color: var(--muted); margin-top: 12px; }

  details {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 4px 18px;
    animation: fadeUp 0.55s var(--ease) 0.18s both;
  }
  summary {
    padding: 14px 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--text);
    cursor: pointer;
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  summary::-webkit-details-marker { display: none; }
  summary .chev { color: var(--muted); transition: transform 0.25s var(--ease); }
  details[open] summary .chev { transform: rotate(180deg); }
  .steps {
    margin: 0;
    padding: 0 0 16px 18px;
    font-size: 13.5px;
    color: var(--muted);
  }
  .steps li { margin-bottom: 6px; }
  .steps strong { color: var(--text); font-weight: 600; }

  .support-btn {
    display: block;
    text-align: center;
    color: var(--muted);
    font-size: 13px;
    font-weight: 500;
    text-decoration: none;
    padding: 8px;
    transition: color 0.15s;
  }
  .support-btn:hover { color: var(--text); }

  .toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%) translateY(20px);
    background: #FFFFFF;
    color: #000000;
    font-size: 14px;
    font-weight: 600;
    padding: 11px 22px;
    border-radius: 999px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s var(--ease), transform 0.28s var(--ease);
  }
  .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
</style>
</head>
<body>
<main class="shell">
  <section class="card">
    <div class="top-row">
      <div class="brand">${esc(brand)}</div>
      <div class="pill-status"><span class="dot"></span>${statusText}</div>
    </div>

    <div class="hero-name">${esc(displayHeading)}</div>
    <div class="hero-sub">${esc(formatRemaining(user.expires_at, now))}</div>
    ${
      claimCode
        ? `<button type="button" class="code-chip" id="copyCodeBtn">Код доступа: ${esc(claimCode)}</button>`
        : ''
    }

    <div class="tiles">
      <div class="tile">
        <div class="tile-k">Действует до</div>
        <div class="tile-v">${esc(formatDateRu(user.expires_at))}</div>
      </div>
      <div class="tile">
        <div class="tile-k">Устройства</div>
        <div class="tile-v">${esc(devicesText)}</div>
      </div>
    </div>

    ${
      !isActive
        ? `<div class="alert">${
            isSuspended && claimCode
              ? `Подписка ожидает активации. Назовите владельцу ваш код <strong>${esc(claimCode)}</strong> после оплаты.`
              : `Подписка неактивна (${statusText.toLowerCase()}). Обратитесь к владельцу для активации.`
          }</div>
          <div class="wait-row"><span class="mini-spin"></span><span>Как только доступ включат, кнопка подключения появится сама</span></div>`
        : `<div class="actions">
      <a class="btn btn-primary" href="${esc(happLink)}">Открыть в Happ</a>
      <div class="row-2">
        <a class="btn btn-secondary" href="${esc(incyLink)}">INCY</a>
        <button class="btn btn-secondary" type="button" id="copyBtn">Скопировать</button>
      </div>
    </div>`
    }
  </section>

  ${
    isActive && qrSvg
      ? `<section class="card qr-card">
    <div class="qr-frame">${qrSvg}</div>
    <div class="qr-label">Отсканируйте QR-код в Happ или INCY</div>
  </section>`
      : ''
  }

  ${
    isActive
      ? `<details>
    <summary>Как подключить вручную <span class="chev">▾</span></summary>
    <ol class="steps">
      <li>Установите приложение <strong>Happ</strong> или <strong>INCY</strong>.</li>
      <li>Нажмите <strong>Открыть в Happ</strong> или скопируйте ссылку.</li>
      <li>В приложении нажмите <strong>+</strong> и добавьте подписку из буфера.</li>
    </ol>
  </details>`
      : ''
  }

  ${supportBlock}
</main>
<div class="toast" id="toast">Ссылка скопирована</div>
<script>
  const subUrl = ${JSON.stringify(subUrl)};
  const subToken = ${JSON.stringify(user.token)};
  const isActiveNow = ${JSON.stringify(isActive)};
  const claimCodeVal = ${JSON.stringify(claimCode)};
  const btn = document.getElementById('copyBtn');
  const codeBtn = document.getElementById('copyCodeBtn');
  const toast = document.getElementById('toast');

  async function doCopy(text, label) {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    toast.textContent = label;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2200);
  }

  if (btn) btn.addEventListener('click', () => doCopy(subUrl, 'Ссылка скопирована'));
  if (codeBtn && claimCodeVal) codeBtn.addEventListener('click', () => doCopy(claimCodeVal, 'Код ' + claimCodeVal + ' скопирован'));

  // Auto-refresh page as soon as admin enables access (no manual F5 needed)
  if (!isActiveNow) {
    setInterval(async () => {
      if (document.hidden) return;
      try {
        const res = await fetch('/api/sub/' + encodeURIComponent(subToken) + '/status', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data.active) location.reload();
      } catch {}
    }, 3000);
  }
</script>
</body>
</html>`;
}
