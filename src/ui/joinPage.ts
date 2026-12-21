import type { AppSettings, InviteLinkRow } from '../types';

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderJoinPage(params: {
  settings: AppSettings;
  invite: InviteLinkRow;
  presetName?: string;
}): string {
  const { settings, invite, presetName = '' } = params;
  const brand = settings.brand_name || 'PrivateVPN';
  const exhausted =
    !invite.enabled ||
    (invite.max_uses > 0 && invite.used_count >= invite.max_uses);

  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${esc(brand)} — Подключение</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  :root {
    --bg: #000000;
    --card: #16171A;
    --card-2: #1F2126;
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
    from { opacity: 0; transform: translateY(16px) scale(0.985); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  .card {
    width: 100%;
    max-width: 390px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 28px 24px;
    text-align: center;
    animation: fadeUp 0.45s var(--ease) both;
  }
  .brand { font-size: 14px; font-weight: 600; color: var(--muted); }
  h1 { margin: 10px 0 6px; font-size: 24px; font-weight: 700; letter-spacing: -0.03em; }
  .desc { font-size: 14px; color: var(--muted); }
  .spinner {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 3px solid var(--card-2);
    border-top-color: #FFFFFF;
    margin: 22px auto 0;
    animation: spin 0.75s linear infinite;
  }
  .notice {
    margin-top: 18px;
    background: rgba(255, 69, 58, 0.12);
    border: 1px solid rgba(255, 69, 58, 0.28);
    color: #FF8A80;
    border-radius: 16px;
    padding: 14px 16px;
    font-size: 14px;
    text-align: left;
  }
  .btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 48px;
    margin-top: 18px;
    border-radius: 999px;
    border: none;
    background: #FFFFFF;
    color: #000000;
    font-size: 15px;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
    transition: transform 0.18s var(--ease), background 0.18s;
  }
  .btn:hover { background: #EDEDEF; transform: translateY(-1px); }
  .btn:active { transform: scale(0.97); }
</style>
</head>
<body>
<div class="card">
  <div class="brand">${esc(brand)}</div>
  <h1 id="title">Подготавливаем доступ</h1>
  <div class="desc" id="desc">Создаём вашу персональную ссылку для Happ и INCY...</div>
  <div class="spinner" id="spinner"></div>
  <div class="notice" id="errBox" style="display:none;"></div>
  <button class="btn" id="retryBtn" style="display:none;" type="button">Попробовать снова</button>
</div>

<script>
  const code = ${JSON.stringify(invite.code)};
  const presetName = ${JSON.stringify(presetName)};
  const exhausted = ${JSON.stringify(exhausted)};
  const storageKey = 'ap_claimed_' + code + (presetName ? '_' + presetName.toLowerCase() : '');

  const titleEl = document.getElementById('title');
  const descEl = document.getElementById('desc');
  const spinEl = document.getElementById('spinner');
  const errEl = document.getElementById('errBox');
  const retryBtn = document.getElementById('retryBtn');

  function showError(msg, canRetry) {
    spinEl.style.display = 'none';
    titleEl.textContent = 'Доступ недоступен';
    descEl.textContent = '';
    errEl.textContent = msg;
    errEl.style.display = 'block';
    retryBtn.style.display = canRetry ? 'flex' : 'none';
  }

  async function run() {
    errEl.style.display = 'none';
    retryBtn.style.display = 'none';
    spinEl.style.display = 'block';

    // 1. If this browser already received a personal link, open it immediately
    const savedToken = localStorage.getItem(storageKey);
    if (savedToken) {
      try {
        const chk = await fetch('/api/join/' + encodeURIComponent(code) + '/check?token=' + encodeURIComponent(savedToken));
        const chkData = await chk.json();
        if (chkData.valid) {
          location.replace('/sub/' + savedToken);
          return;
        }
        localStorage.removeItem(storageKey);
      } catch {}
    }

    if (exhausted) {
      showError('Приглашение закрыто или достигнут лимит активаций. Обратитесь к владельцу.', false);
      return;
    }

    // 2. Instantly mint a unique personal link (zero forms!)
    try {
      const res = await fetch('/api/join/' + encodeURIComponent(code), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: presetName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось получить доступ');
      localStorage.setItem(storageKey, data.token);
      location.replace('/sub/' + data.token);
    } catch (ex) {
      showError(ex.message, true);
    }
  }

  retryBtn.addEventListener('click', run);
  run();
</script>
</body>
</html>`;
}
