export function renderAdminPage(brandName: string): string {
  const safeBrand = brandName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex, nofollow" />
<title>${safeBrand} — Панель</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  :root {
    --bg: #000000;
    --surface: #16171A;
    --surface-2: #1F2126;
    --surface-3: #282B32;
    --border: rgba(255, 255, 255, 0.08);
    --border-hover: rgba(255, 255, 255, 0.16);
    --text: #FFFFFF;
    --muted: #8E929B;
    --dim: #636770;
    --blue: #0075EB;
    --ok: #30D158;
    --warn: #FF9F0A;
    --bad: #FF453A;
    --ease: cubic-bezier(0.22, 1, 0.36, 1);
  }
  body {
    margin: 0;
    min-height: 100vh;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Inter, Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
  }
  button, input, select { font-family: inherit; font-size: 13.5px; }
  .hidden { display: none !important; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .num { font-variant-numeric: tabular-nums; }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(14px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes modalIn {
    from { opacity: 0; transform: scale(0.95) translateY(10px); }
    to { opacity: 1; transform: scale(1) translateY(0); }
  }
  @keyframes pulseOk {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.3); opacity: 0.65; }
  }

  /* Login */
  .login-wrap {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }
  .login-card {
    width: 100%;
    max-width: 370px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 28px;
    animation: fadeUp 0.5s var(--ease) both;
  }
  .login-card h1 { margin: 0 0 6px; font-size: 24px; font-weight: 700; letter-spacing: -0.03em; }
  .login-card p { margin: 0 0 22px; font-size: 14px; color: var(--muted); }

  /* Header & Revolut Segmented Tabs */
  .topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    background: rgba(0, 0, 0, 0.82);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--border);
  }
  .topbar-inner {
    max-width: 1140px;
    margin: 0 auto;
    padding: 12px 20px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .brand-row { display: flex; align-items: center; gap: 10px; }
  .brand-mark {
    width: 28px;
    height: 28px;
    border-radius: 9px;
    background: #FFFFFF;
    color: #000000;
    font-weight: 800;
    font-size: 15px;
    display: flex;
    align-items: center;
    justify-content: center;
    letter-spacing: -0.04em;
  }
  .brand-name { font-size: 16px; font-weight: 700; letter-spacing: -0.02em; }

  .segmented {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 4px;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    max-width: 100%;
  }
  .segmented::-webkit-scrollbar { display: none; }
  .tab {
    background: transparent;
    color: var(--muted);
    border: none;
    border-radius: 999px;
    padding: 7px 14px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: color 0.2s, background 0.22s var(--ease), transform 0.15s;
  }
  .tab:hover { color: var(--text); }
  .tab:active { transform: scale(0.96); }
  .tab.active {
    background: #FFFFFF;
    color: #000000;
  }
  .tab-count {
    display: inline-block;
    margin-left: 5px;
    font-size: 11px;
    opacity: 0.7;
    font-variant-numeric: tabular-nums;
  }

  .top-actions { display: flex; align-items: center; gap: 8px; }

  .main {
    max-width: 1140px;
    margin: 0 auto;
    padding: 24px 20px 72px;
  }

  /* Metrics Cards (Revolut Balance Tiles) */
  .metrics {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 12px;
    margin-bottom: 24px;
  }
  @media (max-width: 860px) {
    .topbar-inner { padding: 10px 14px; gap: 10px; }
    .brand-row { order: 1; }
    .top-actions { order: 2; margin-left: auto; }
    .segmented { order: 3; width: 100%; }
    .main { padding: 16px 12px 56px; }
    .metrics { grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 18px; }
    .metric { padding: 14px; border-radius: 16px; }
    .metric-v { font-size: 22px; }
    .metric:last-child {
      grid-column: 1 / -1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
    }
    .metric:last-child .metric-v.status-v { margin-top: 0; }
  }
  @media (max-width: 600px) {
    .rcard { padding: 15px; border-radius: 18px; }
    .info-grid { grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .info-tile { padding: 9px 11px; border-radius: 12px; }
    .info-v { font-size: 12px; }
    .link-str { min-width: 120px; font-size: 12px; }
    .toolbar .input, .toolbar .select { max-width: none !important; }
    .toolbar .btn-primary { width: 100%; }
  }
  .blocked-alert {
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(255, 69, 58, 0.12);
    border: 1px solid rgba(255, 69, 58, 0.28);
    color: #FF8A80;
    font-size: 12.5px;
    line-height: 1.4;
  }
  .metric {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 18px;
    transition: transform 0.25s var(--ease), border-color 0.2s;
    animation: fadeUp 0.45s var(--ease) both;
  }
  .metric:nth-child(2) { animation-delay: 0.04s; }
  .metric:nth-child(3) { animation-delay: 0.08s; }
  .metric:nth-child(4) { animation-delay: 0.12s; }
  .metric:nth-child(5) { animation-delay: 0.16s; }
  .metric:hover { transform: translateY(-2px); border-color: var(--border-hover); }
  .metric-k { font-size: 12px; color: var(--muted); font-weight: 500; }
  .metric-v {
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.03em;
    margin-top: 6px;
    font-variant-numeric: tabular-nums;
  }
  .metric-v.status-v {
    font-size: 14px;
    font-weight: 600;
    margin-top: 12px;
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .banner {
    background: rgba(255, 159, 10, 0.12);
    border: 1px solid rgba(255, 159, 10, 0.3);
    color: #FFD166;
    border-radius: 16px;
    padding: 13px 16px;
    font-size: 13.5px;
    margin-bottom: 16px;
    animation: fadeUp 0.35s var(--ease) both;
  }

  /* Toolbar */
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 16px;
  }
  .toolbar-left { display: flex; flex-wrap: wrap; gap: 8px; flex: 1; min-width: 240px; }

  .input, .select {
    width: 100%;
    height: 42px;
    padding: 0 14px;
    background: var(--surface-2);
    border: 1px solid transparent;
    border-radius: 12px;
    color: var(--text);
    outline: none;
    transition: border-color 0.2s, background 0.2s;
  }
  .input:focus, .select:focus { border-color: var(--blue); background: #24272D; }
  .masked { -webkit-text-security: disc; }
  .field { margin-bottom: 14px; }
  .field label { display: block; font-size: 12.5px; font-weight: 500; color: var(--muted); margin-bottom: 6px; }
  .hint { font-size: 12px; color: var(--dim); margin-top: 5px; }

  /* Revolut Pill Buttons */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 40px;
    padding: 0 18px;
    border-radius: 999px;
    border: none;
    background: var(--surface-2);
    color: var(--text);
    font-weight: 600;
    cursor: pointer;
    text-decoration: none;
    white-space: nowrap;
    transition: transform 0.18s var(--ease), background 0.18s, color 0.18s;
  }
  .btn:hover { background: var(--surface-3); transform: translateY(-1px); }
  .btn:active { transform: scale(0.96); }
  .btn-primary { background: #FFFFFF; color: #000000; }
  .btn-primary:hover { background: #E9E9EC; }
  .btn-blue { background: var(--blue); color: #FFFFFF; }
  .btn-blue:hover { background: #1984F0; }
  .btn-danger { background: rgba(255, 69, 58, 0.14); color: #FF6961; }
  .btn-danger:hover { background: rgba(255, 69, 58, 0.24); }
  .btn-ok { background: rgba(48, 209, 88, 0.14); color: #5AE27B; }
  .btn-ok:hover { background: rgba(48, 209, 88, 0.24); }
  .btn-sm { height: 32px; padding: 0 13px; font-size: 12.5px; }

  /* Revolut Cards List */
  .card-stack { display: flex; flex-direction: column; gap: 12px; }
  .rcard {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 20px;
    transition: border-color 0.2s, transform 0.25s var(--ease);
    animation: fadeUp 0.4s var(--ease) both;
  }
  .rcard:hover { border-color: var(--border-hover); }

  .card-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }
  .card-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .card-sub { font-size: 13px; color: var(--muted); margin-top: 3px; }

  .dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
  .dot-ok { background: var(--ok); animation: pulseOk 2.6s ease-in-out infinite; }
  .dot-warn { background: var(--warn); }
  .dot-bad { background: var(--bad); }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    background: var(--surface-2);
    color: var(--muted);
  }
  .pill-ok { background: rgba(48, 209, 88, 0.14); color: #5AE27B; }
  .pill-warn { background: rgba(255, 159, 10, 0.14); color: #FFB340; }
  .pill-bad { background: rgba(255, 69, 58, 0.14); color: #FF6961; }
  .pill-blue { background: rgba(0, 117, 235, 0.18); color: #58A6FF; }

  .meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    font-size: 12.5px;
    color: var(--muted);
    margin-top: 12px;
  }
  .meta-row b { color: var(--text); font-weight: 600; }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
    gap: 10px;
    margin-top: 14px;
  }
  .info-tile {
    background: var(--surface-2);
    border-radius: 14px;
    padding: 11px 13px;
  }
  .info-k { font-size: 11px; color: var(--muted); }
  .info-v { font-size: 13px; font-weight: 600; margin-top: 3px; word-break: break-all; }

  .link-strip {
    margin-top: 14px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    background: #0D0E10;
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 7px 8px 7px 14px;
  }
  .link-str {
    flex: 1;
    min-width: 180px;
    font-size: 12.5px;
    color: #C4C7CE;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .actions-row {
    margin-top: 14px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .devices-drawer {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
    animation: fadeUp 0.3s var(--ease) both;
  }
  .dev-item {
    background: #0D0E10;
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 14px;
    margin-top: 10px;
  }

  /* Switch */
  .switch-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 0;
    border-bottom: 1px solid var(--border);
  }
  .switch-row:last-of-type { border-bottom: none; }
  .sw-title { font-size: 14px; font-weight: 600; }
  .sw-desc { font-size: 12.5px; color: var(--muted); margin-top: 2px; }
  .switch { position: relative; width: 44px; height: 26px; flex-shrink: 0; }
  .switch input { opacity: 0; width: 0; height: 0; position: absolute; }
  .slider {
    position: absolute;
    inset: 0;
    background: #2C2F36;
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.22s var(--ease);
  }
  .slider::before {
    content: "";
    position: absolute;
    height: 20px;
    width: 20px;
    left: 3px;
    top: 3px;
    background: #FFFFFF;
    border-radius: 50%;
    transition: transform 0.25s var(--ease);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  }
  .switch input:checked + .slider { background: var(--blue); }
  .switch input:checked + .slider::before { transform: translateX(18px); }

  .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
  .sec-title { font-size: 16px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 16px; }

  /* Table */
  .table-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 22px;
    overflow: hidden;
    animation: fadeUp 0.4s var(--ease) both;
  }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 12px 16px; border-bottom: 1px solid var(--border); vertical-align: top; }
  th { font-size: 11.5px; font-weight: 600; color: var(--muted); background: var(--surface-2); }
  tr:last-child td { border-bottom: none; }
  .empty { padding: 42px 20px; text-align: center; color: var(--muted); font-size: 14px; }

  /* Modal */
  .modal-bg {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    z-index: 60;
  }
  .modal {
    width: 100%;
    max-width: 470px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 24px;
    padding: 24px;
    max-height: 92vh;
    overflow-y: auto;
    animation: modalIn 0.28s var(--ease) both;
  }
  .modal h2 { margin: 0 0 18px; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
  .modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }

  /* Toast */
  .toast {
    position: fixed;
    bottom: 24px;
    left: 50%;
    transform: translateX(-50%) translateY(20px);
    background: #FFFFFF;
    color: #000000;
    padding: 11px 22px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 600;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s var(--ease), transform 0.28s var(--ease);
    z-index: 100;
  }
  .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
  .toast.bad { background: var(--bad); color: #FFFFFF; }
</style>
</head>
<body>

<!-- LOGIN -->
<div id="loginView" class="login-wrap">
  <form id="loginForm" class="login-card">
    <h1>Вход</h1>
    <p>Управление подписками и устройствами</p>
    <div class="field">
      <label>Логин</label>
      <input class="input" id="loginUser" value="admin" autocomplete="username" required />
    </div>
    <div class="field">
      <label>Пароль</label>
      <input class="input" id="loginPass" type="password" autocomplete="current-password" required />
    </div>
    <div id="loginError" style="color:#FF6961;font-size:13px;margin-bottom:14px;" class="hidden"></div>
    <button class="btn btn-primary" style="width:100%;height:46px;" type="submit">Войти</button>
  </form>
</div>

<!-- DASHBOARD -->
<div id="appView" class="hidden">
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand-row">
        <div class="brand-mark">A</div>
        <div class="brand-name" id="headerBrand">${safeBrand}</div>
      </div>

      <nav class="segmented" id="navTabs">
        <button class="tab active" data-tab="users">Подписки<span class="tab-count" id="cntUsers"></span></button>
        <button class="tab" data-tab="devices">Устройства<span class="tab-count" id="cntDevices"></span></button>
        <button class="tab" data-tab="invites">Общие ссылки<span class="tab-count" id="cntInvites"></span></button>
        <button class="tab" data-tab="settings">Настройки</button>
        <button class="tab" data-tab="logs">Журнал</button>
      </nav>

      <div class="top-actions">
        <button class="btn btn-sm" id="btnRefresh">Обновить</button>
        <button class="btn btn-sm" id="btnLogout">Выйти</button>
      </div>
    </div>
  </header>

  <main class="main" id="mainRoot">
    <div id="noStorageBanner" class="banner hidden">
      База данных не подключена. В Vercel откройте Storage → Create Database → Upstash Redis и сделайте Redeploy.
    </div>
    <div id="noUpstreamBanner" class="banner hidden">
      Основная ссылка Alius не задана. Перейдите в «Настройки» и добавьте её.
    </div>

    <section class="metrics">
      <div class="metric"><div class="metric-k">Подписки</div><div class="metric-v" id="stTotal">0</div></div>
      <div class="metric"><div class="metric-k">Активные</div><div class="metric-v" id="stActive">0</div></div>
      <div class="metric"><div class="metric-k">Устройства</div><div class="metric-v" id="stDevices">0</div></div>
      <div class="metric"><div class="metric-k">Общие ссылки</div><div class="metric-v" id="stInvites">0</div></div>
      <div class="metric"><div class="metric-k">Alius</div><div class="metric-v status-v" id="stUpstream">—</div></div>
    </section>

    <!-- TAB: USERS -->
    <section id="tab-users">
      <div class="toolbar">
        <div class="toolbar-left">
          <input class="input" id="searchInput" placeholder="Поиск по имени, заметке, модели, HWID..." style="max-width:340px;" />
          <select class="select" id="statusFilter" style="max-width:210px;">
            <option value="all">Все статусы</option>
            <option value="active">Активные</option>
            <option value="blocked">Попытки доп. устр.</option>
            <option value="expired">Истёкшие</option>
            <option value="suspended">Отключённые</option>
          </select>
        </div>
        <button class="btn btn-primary" id="btnAddUser">Добавить друга</button>
      </div>
      <div class="card-stack" id="userList"></div>
    </section>

    <!-- TAB: ALL DEVICES -->
    <section id="tab-devices" class="hidden">
      <div class="toolbar">
        <div class="toolbar-left">
          <input class="input" id="deviceSearch" placeholder="Поиск по модели, ОС, HWID, владельцу, IP..." style="max-width:360px;" />
        </div>
        <div style="font-size:13px;color:var(--muted);" id="devicesSummary"></div>
      </div>
      <div class="card-stack" id="allDevicesList"></div>
    </section>

    <!-- TAB: INVITES -->
    <section id="tab-invites" class="hidden">
      <div class="toolbar">
        <div style="font-size:13.5px;color:var(--muted);">
          Одна ссылка на всех — каждый друг получает свой отдельный токен для Happ и INCY.
        </div>
        <button class="btn btn-primary" id="btnAddInvite">Создать общую ссылку</button>
      </div>
      <div class="card-stack" id="inviteList"></div>
    </section>

    <!-- TAB: SETTINGS -->
    <section id="tab-settings" class="hidden">
      <form id="settingsForm" class="rcard" autocomplete="off">
        <h2 class="sec-title">Основная подписка Alius</h2>
        <div class="field">
          <label>Единая ссылка Alius (скрыта от всех друзей)</label>
          <div style="display:flex;gap:8px;">
            <input class="input mono masked" id="setUpstreamUrl" type="text" placeholder="https://..." autocomplete="off" />
            <button type="button" class="btn" id="btnToggleUrl">Показать</button>
          </div>
          <div class="hint">При смене ссылки в Alius вставьте новую здесь — все активные друзья обновятся сами.</div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:24px;">
          <button type="button" class="btn btn-sm btn-blue" id="btnTestUpstream">Проверить ссылку</button>
          <button type="button" class="btn btn-sm" id="btnClearCache">Сбросить кэш</button>
          <span id="testResult" style="font-size:13px;color:var(--muted);"></span>
        </div>

        <h2 class="sec-title">Профиль и трафик (ГБ)</h2>
        <div class="grid-2">
          <div class="field">
            <label>Название профиля в Happ / INCY</label>
            <input class="input" id="setBrandName" placeholder="PrivateVPN" />
          </div>
          <div class="field">
            <label>Ссылка поддержки (https://... или пусто)</label>
            <input class="input" id="setSupportUrl" placeholder="https://t.me/username" />
          </div>
          <div class="field">
            <label>Отображение ГБ в клиенте</label>
            <select class="select" id="setTrafficMode">
              <option value="alius">Брать реальные ГБ из Alius</option>
              <option value="custom">Указать свой лимит в ГБ</option>
              <option value="hide">Скрыть ГБ (показывать только срок)</option>
            </select>
          </div>
          <div class="field">
            <label>Лимит ГБ по умолчанию (0 = не задан)</label>
            <input class="input num" id="setDefaultGb" type="number" min="0" max="100000" value="0" />
          </div>
          <div class="field">
            <label>Автообновление профиля (часы)</label>
            <input class="input num" id="setUpdateHours" type="number" min="1" max="168" value="1" />
          </div>
          <div class="field">
            <label>Кэш ответа Alius (секунды)</label>
            <input class="input num" id="setCacheTtl" type="number" min="0" max="3600" value="60" />
          </div>
          <div class="field">
            <label>User-Agent для запросов к Alius</label>
            <input class="input mono" id="setUpstreamUa" placeholder="Happ/2.0" />
          </div>
          <div class="field">
            <label>Фиксированный x-hwid для Alius (необязательно)</label>
            <input class="input mono" id="setUpstreamHwid" placeholder="Оставьте пустым" />
          </div>
        </div>

        <h2 class="sec-title" style="margin-top:12px;">Защита и доступ</h2>

        <div class="switch-row">
          <div>
            <div class="sw-title">Скрывать настройки и ключи в Happ</div>
            <div class="sw-desc">Заголовок hide-settings: 1 — нельзя посмотреть или скопировать сырой vless:// ключ.</div>
          </div>
          <label class="switch"><input type="checkbox" id="setHideSettings" /><span class="slider"></span></label>
        </div>

        <div class="switch-row">
          <div>
            <div class="sw-title">Принудительный HWID в Happ</div>
            <div class="sw-desc">Передаёт модель устройства, ОС, версию и HWID при каждом обновлении.</div>
          </div>
          <label class="switch"><input type="checkbox" id="setForceHwid" /><span class="slider"></span></label>
        </div>

        <div class="switch-row">
          <div>
            <div class="sw-title">Очищать серверы при отключении</div>
            <div class="sw-desc">При отключении или истечении отдаёт пустой профиль 200 OK, чтобы Happ затёр кэш.</div>
          </div>
          <label class="switch"><input type="checkbox" id="setWipeOnRevoke" /><span class="slider"></span></label>
        </div>

        <div class="switch-row">
          <div>
            <div class="sw-title">Строгий HWID для всех</div>
            <div class="sw-desc">Блокирует клиенты без x-hwid. Оставьте выключенным для INCY.</div>
          </div>
          <label class="switch"><input type="checkbox" id="setRequireHwidGlobal" /><span class="slider"></span></label>
        </div>

        <div style="margin-top:20px;">
          <button class="btn btn-primary" type="submit">Сохранить настройки</button>
        </div>
      </form>
    </section>

    <!-- TAB: LOGS -->
    <section id="tab-logs" class="hidden">
      <div class="toolbar">
        <div class="toolbar-left">
          <select class="select" id="logFilter" style="max-width:240px;">
            <option value="all">Все события (до 100)</option>
            <option value="device_limit">Только попытки доп. устройств</option>
            <option value="errors">Только отказы и ошибки</option>
          </select>
        </div>
        <button class="btn btn-sm" id="btnReloadLogs">Обновить</button>
      </div>
      <div class="table-card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Время</th>
              <th>Пользователь</th>
              <th>Статус</th>
              <th>Устройство / HWID</th>
              <th>Клиент</th>
              <th>IP / Локация</th>
            </tr>
          </thead>
          <tbody id="logsBody"></tbody>
        </table>
      </div>
    </section>
  </main>
</div>

<!-- MODAL: USER -->
<div id="userModalBg" class="modal-bg hidden">
  <form id="userForm" class="modal">
    <h2 id="modalTitle">Новый пользователь</h2>
    <input type="hidden" id="editUserId" />
    <div class="field">
      <label>Имя</label>
      <input class="input" id="fName" placeholder="Например: Саша" required />
    </div>
    <div class="field">
      <label>Заметка</label>
      <input class="input" id="fNote" placeholder="Telegram, сумма оплаты и т.д." />
    </div>
    <div class="grid-2">
      <div class="field">
        <label>Лимит устройств (0 = ∞)</label>
        <input class="input num" id="fMaxDevices" type="number" min="0" max="50" value="1" />
      </div>
      <div class="field">
        <label>Лимит ГБ (0 = общий)</label>
        <input class="input num" id="fTrafficGb" type="number" min="0" max="100000" value="0" />
      </div>
    </div>
    <div class="grid-2">
      <div class="field">
        <label>Статус</label>
        <select class="select" id="fStatus">
          <option value="active">Активен</option>
          <option value="suspended">Отключён</option>
        </select>
      </div>
      <div class="field">
        <label>Название профиля</label>
        <input class="input" id="fProfileTitle" placeholder="По умолчанию" />
      </div>
    </div>
    <div class="field">
      <label>Действует до (пусто = бессрочно)</label>
      <input class="input" id="fExpires" type="datetime-local" />
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn btn-sm" data-preset-days="30">+30 дн</button>
        <button type="button" class="btn btn-sm" data-preset-days="90">+90 дн</button>
        <button type="button" class="btn btn-sm" data-preset-days="365">+1 год</button>
        <button type="button" class="btn btn-sm" data-preset-days="0">Бессрочно</button>
      </div>
    </div>
    <div class="switch-row" style="border-bottom:none;padding-bottom:0;">
      <div>
        <div class="sw-title">Требовать HWID</div>
        <div class="sw-desc">Только для клиентов с передачей ID устройства.</div>
      </div>
      <label class="switch"><input type="checkbox" id="fRequireHwid" /><span class="slider"></span></label>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn" id="btnCloseModal">Отмена</button>
      <button type="submit" class="btn btn-primary">Сохранить</button>
    </div>
  </form>
</div>

<!-- MODAL: INVITE -->
<div id="inviteModalBg" class="modal-bg hidden">
  <form id="inviteForm" class="modal">
    <h2>Новая общая ссылка</h2>
    <div class="field">
      <label>Название</label>
      <input class="input" id="invLabel" placeholder="Например: Чат друзей" required />
    </div>
    <div class="field">
      <label>Код в адресе (необязательно)</label>
      <input class="input mono" id="invCode" placeholder="friends → /join/friends" />
    </div>
    <div class="grid-2">
      <div class="field">
        <label>Срок каждому (дн., 0 = ∞)</label>
        <input class="input num" id="invDays" type="number" min="0" max="3650" value="30" />
      </div>
      <div class="field">
        <label>Устройств на чел. (0 = ∞)</label>
        <input class="input num" id="invMaxDev" type="number" min="0" max="20" value="1" />
      </div>
    </div>
    <div class="field">
      <label>Лимит активаций (0 = безлимит)</label>
      <input class="input num" id="invMaxUses" type="number" min="0" max="1000" value="0" />
    </div>
    <div class="switch-row">
      <div>
        <div class="sw-title">Сразу активировать доступ</div>
        <div class="sw-desc">Если выключено — доступ откроется только после вашего одобрения.</div>
      </div>
      <label class="switch"><input type="checkbox" id="invAutoApprove" checked /><span class="slider"></span></label>
    </div>
    <div class="switch-row" style="border-bottom:none;padding-bottom:0;">
      <div>
        <div class="sw-title">Требовать HWID</div>
        <div class="sw-desc">Только для клиентов с передачей ID устройства.</div>
      </div>
      <label class="switch"><input type="checkbox" id="invRequireHwid" /><span class="slider"></span></label>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn" id="btnCloseInviteModal">Отмена</button>
      <button type="submit" class="btn btn-primary">Создать</button>
    </div>
  </form>
</div>

<div class="toast" id="toast"></div>

<script>
let state = { users: [], invites: [], settings: null, logs: [], storageMode: 'local-file' };
const expandedDevices = new Set();

function toast(msg, type = 'ok') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show' + (type === 'bad' ? ' bad' : '');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2500);
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(ts) {
  if (!ts) return 'Бессрочно';
  return new Date(ts * 1000).toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function fmtGb(bytes) {
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' ГБ';
}

function toDatetimeLocal(ts) {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const pad = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) +
         'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

async function copyText(txt, msg = 'Скопировано') {
  try { await navigator.clipboard.writeText(txt); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(msg);
}

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  if (res.status === 401 && path !== '/api/admin/login') {
    showLogin();
    throw new Error('Требуется вход');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Ошибка ' + res.status));
  return data;
}

function showLogin() {
  document.getElementById('loginView').classList.remove('hidden');
  document.getElementById('appView').classList.add('hidden');
}

function showApp() {
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');
}

async function loadDashboard() {
  const data = await api('/api/admin/dashboard');
  state.users = data.users || [];
  state.invites = data.invites || [];
  state.settings = data.settings;
  state.logs = data.logs || [];
  state.storageMode = data.storageMode || 'local-file';
  renderAll();
}

function renderAll() {
  const s = state.settings;
  const brand = s.brand_name || 'PrivateVPN';
  document.getElementById('headerBrand').textContent = brand;
  document.querySelector('.brand-mark').textContent = brand.slice(0, 1).toUpperCase();
  document.getElementById('noStorageBanner').classList.toggle('hidden', state.storageMode !== 'vercel-unconfigured');
  document.getElementById('noUpstreamBanner').classList.toggle('hidden', !!s.upstream_url);

  const activeCount = state.users.filter(u => u.status === 'active' && !u.is_expired).length;
  const totalDevices = state.users.reduce((acc, u) => acc + u.device_count, 0);
  document.getElementById('stTotal').textContent = state.users.length;
  document.getElementById('stActive').textContent = activeCount;
  document.getElementById('stDevices').textContent = totalDevices;
  document.getElementById('stInvites').textContent = state.invites.length;
  document.getElementById('cntUsers').textContent = state.users.length ? ' ' + state.users.length : '';
  document.getElementById('cntDevices').textContent = totalDevices ? ' ' + totalDevices : '';
  document.getElementById('cntInvites').textContent = state.invites.length ? ' ' + state.invites.length : '';

  document.getElementById('stUpstream').innerHTML = s.upstream_url
    ? '<span class="dot dot-ok"></span>Подключён'
    : '<span class="dot dot-warn"></span>Не задан';

  document.getElementById('setUpstreamUrl').value = s.upstream_url || '';
  document.getElementById('setBrandName').value = s.brand_name || '';
  document.getElementById('setSupportUrl').value = s.support_url || '';
  document.getElementById('setTrafficMode').value = s.traffic_mode || 'alius';
  document.getElementById('setDefaultGb').value = s.default_traffic_gb ?? 0;
  document.getElementById('setUpdateHours').value = s.update_interval_hours;
  document.getElementById('setCacheTtl').value = s.cache_ttl_seconds;
  document.getElementById('setUpstreamUa').value = s.upstream_user_agent || 'Happ/2.0';
  document.getElementById('setUpstreamHwid').value = s.upstream_fixed_hwid || '';
  document.getElementById('setHideSettings').checked = !!s.hide_settings;
  document.getElementById('setForceHwid').checked = !!s.force_hwid;
  document.getElementById('setWipeOnRevoke').checked = !!s.wipe_on_revoke;
  document.getElementById('setRequireHwidGlobal').checked = !!s.require_hwid_global;

  renderUsers();
  renderAllDevices();
  renderInvites();
  renderLogs();
}

function renderUsers() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const filter = document.getElementById('statusFilter').value;
  const origin = location.origin;

  const filtered = state.users.filter(u => {
    if (q) {
      const hay = [
        u.name, u.note, u.invite_label, u.claim_code ? '#' + u.claim_code : '', u.last_ip, u.last_geo, u.token,
        ...(u.devices || []).flatMap(d => [d.device_model, d.device_os, d.hwid, d.app_ua, d.last_ip, d.geo])
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (filter === 'active') return u.status === 'active' && !u.is_expired;
    if (filter === 'blocked') return (u.blocked_attempts || 0) > 0;
    if (filter === 'expired') return u.is_expired;
    if (filter === 'suspended') return u.status !== 'active';
    return true;
  });

  const container = document.getElementById('userList');
  if (filtered.length === 0) {
    container.innerHTML = '<div class="rcard empty">Подписок пока нет. Добавьте друга вручную или создайте общую ссылку.</div>';
    return;
  }

  container.innerHTML = filtered.map((u, idx) => {
    const subUrl = origin + '/sub/' + u.token;
    const statusPill = u.status !== 'active'
      ? '<span class="pill pill-bad"><span class="dot dot-bad"></span>Отключён</span>'
      : u.is_expired
        ? '<span class="pill pill-warn"><span class="dot dot-warn"></span>Истёк</span>'
        : '<span class="pill pill-ok"><span class="dot dot-ok"></span>Активен</span>';
    const devLimit = u.max_devices > 0 ? (u.device_count + ' / ' + u.max_devices) : (u.device_count + ' / ∞');
    const isExp = expandedDevices.has(u.id);
    const latestDev = u.devices && u.devices[0];

    const latestTile = latestDev ? \`
      <div class="info-grid">
        <div class="info-tile"><div class="info-k">Устройство</div><div class="info-v">\${esc(latestDev.device_model || 'Неизвестно')}\${latestDev.device_os ? ' · ' + esc(latestDev.device_os) : ''}</div></div>
        <div class="info-tile"><div class="info-k">HWID</div><div class="info-v mono">\${esc(latestDev.hwid.slice(0, 16))}…</div></div>
        <div class="info-tile"><div class="info-k">Клиент</div><div class="info-v mono">\${esc(latestDev.app_ua ? latestDev.app_ua.split('/').slice(0,2).join(' ') : '—')}</div></div>
        <div class="info-tile"><div class="info-k">IP / Локация</div><div class="info-v mono">\${esc([latestDev.geo, latestDev.last_ip].filter(Boolean).join(' · ') || 'Локально')}</div></div>
      </div>
    \` : '';

    const devicesHtml = isExp ? \`
      <div class="devices-drawer">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:13px;font-weight:600;color:var(--muted);">Привязанные устройства (\${u.devices.length})</span>
          \${u.devices.length ? \`<button class="btn btn-danger btn-sm" data-action="clear-devices" data-id="\${u.id}">Сбросить все</button>\` : ''}
        </div>
        \${u.devices.length === 0
          ? '<div style="font-size:13px;color:var(--dim);margin-top:8px;">Устройства появятся после подключения в Happ.</div>'
          : u.devices.map(d => \`
            <div class="dev-item">
              <div class="info-grid" style="margin-top:0;">
                <div class="info-tile"><div class="info-k">Модель</div><div class="info-v">\${esc(d.device_model || '—')}</div></div>
                <div class="info-tile"><div class="info-k">Система</div><div class="info-v">\${esc([d.device_os, d.os_version].filter(Boolean).join(' ') || '—')}</div></div>
                <div class="info-tile"><div class="info-k">Полный HWID</div><div class="info-v mono">\${esc(d.hwid)}</div></div>
                <div class="info-tile"><div class="info-k">Клиент</div><div class="info-v mono">\${esc(d.app_ua || '—')}</div></div>
                <div class="info-tile"><div class="info-k">IP / Локация</div><div class="info-v mono">\${esc([d.last_ip, d.geo].filter(Boolean).join(' · ') || '—')}</div></div>
                <div class="info-tile"><div class="info-k">Первый / последний вход</div><div class="info-v num">\${fmtDate(d.first_seen_at)}<br/>\${fmtDate(d.last_seen_at)}</div></div>
              </div>
              <div class="actions-row">
                <button class="btn btn-sm" data-action="copy" data-val="\${esc(d.hwid)}" data-msg="HWID скопирован">Копировать HWID</button>
                <button class="btn btn-danger btn-sm" data-action="delete-device" data-id="\${d.id}">Удалить устройство</button>
              </div>
            </div>
          \`).join('')
        }
      </div>
    \` : '';

    return \`
      <article class="rcard" style="animation-delay:\${Math.min(idx * 0.04, 0.28)}s">
        <div class="card-head">
          <div>
            <div class="card-title-row">
              <span>\${esc(u.name)}</span>
              \${statusPill}
              \${(u.blocked_attempts || 0) > 0 ? '<span class="pill pill-bad">⚠ ' + u.blocked_attempts + ' доп. устр.</span>' : ''}
              \${u.claim_code ? '<span class="pill mono">#' + esc(u.claim_code) + '</span>' : ''}
              \${u.invite_label ? '<span class="pill pill-blue">' + esc(u.invite_label) + '</span>' : ''}
              \${u.traffic_limit_gb > 0 ? '<span class="pill num">' + u.traffic_limit_gb + ' ГБ</span>' : ''}
              \${u.require_hwid ? '<span class="pill">Строгий HWID</span>' : ''}
            </div>
            \${u.note ? '<div class="card-sub">' + esc(u.note) + '</div>' : ''}
          </div>
          <button class="btn btn-sm num" data-action="toggle-devices" data-id="\${u.id}">Устройства: \${devLimit} \${isExp ? '▴' : '▾'}</button>
        </div>

        <div class="meta-row num">
          <span>До: <b>\${fmtDate(u.expires_at)}</b></span>
          <span>Попыток доп. устр.: <b style="\${(u.blocked_attempts || 0) > 0 ? 'color:#FF6961' : ''}">\${u.blocked_attempts || 0}</b></span>
          <span>Последний визит: <b>\${u.last_seen_at ? fmtDate(u.last_seen_at) : 'нет'}</b></span>
        </div>

        \${(u.blocked_attempts || 0) > 0 && u.last_blocked_info ? \`
          <div class="blocked-alert">
            <strong>Попытка лишнего устройства:</strong> \${esc(u.last_blocked_info)}\${u.last_blocked_at ? ' · ' + fmtDate(u.last_blocked_at) : ''}
          </div>
        \` : ''}

        \${latestTile}

        <div class="link-strip">
          <div class="link-str mono" title="\${esc(subUrl)}">\${esc(subUrl)}</div>
          <button class="btn btn-primary btn-sm" data-action="copy" data-val="\${esc(subUrl)}" data-msg="Ссылка скопирована">Копировать</button>
          <a class="btn btn-sm" href="\${esc(subUrl)}" target="_blank">Открыть</a>
          <button class="btn btn-sm" data-action="rotate-token" data-id="\${u.id}">Сменить токен</button>
        </div>

        <div class="actions-row">
          <button class="btn btn-sm" data-action="rename-user" data-id="\${u.id}">Подписать имя</button>
          <button class="btn btn-sm" data-action="extend-user" data-id="\${u.id}">+30 дней</button>
          <button class="btn \${u.status === 'active' ? '' : 'btn-ok'} btn-sm" data-action="toggle-user" data-id="\${u.id}" data-status="\${u.status === 'active' ? 'suspended' : 'active'}">
            \${u.status === 'active' ? 'Отключить' : 'Включить'}
          </button>
          <button class="btn btn-sm" data-action="edit-user" data-id="\${u.id}">Изменить</button>
          <button class="btn btn-danger btn-sm" data-action="delete-user" data-id="\${u.id}">Удалить</button>
        </div>
        \${devicesHtml}
      </article>
    \`;
  }).join('');
}

function renderAllDevices() {
  const q = document.getElementById('deviceSearch').value.trim().toLowerCase();
  const origin = location.origin;
  const rows = [];
  for (const u of state.users) {
    for (const d of (u.devices || [])) {
      rows.push({ user: u, dev: d });
    }
  }
  rows.sort((a, b) => b.dev.last_seen_at - a.dev.last_seen_at);

  const filtered = rows.filter(({ user, dev }) => {
    if (!q) return true;
    const hay = [
      user.name, user.note, user.token, user.invite_label,
      dev.device_model, dev.device_os, dev.os_version, dev.hwid, dev.app_ua, dev.last_ip, dev.geo
    ].join(' ').toLowerCase();
    return hay.includes(q);
  });

  document.getElementById('devicesSummary').textContent = 'Показано устройств: ' + filtered.length + ' из ' + rows.length;
  const container = document.getElementById('allDevicesList');

  if (!filtered.length) {
    container.innerHTML = '<div class="rcard empty">Подключённых устройств пока нет. Они появятся сразу после добавления ссылки в Happ.</div>';
    return;
  }

  container.innerHTML = filtered.map(({ user: u, dev: d }, idx) => {
    const subUrl = origin + '/sub/' + u.token;
    const statusPill = u.status !== 'active'
      ? '<span class="pill pill-bad"><span class="dot dot-bad"></span>Подписка отключена</span>'
      : u.is_expired
        ? '<span class="pill pill-warn"><span class="dot dot-warn"></span>Истекла</span>'
        : '<span class="pill pill-ok"><span class="dot dot-ok"></span>Активна</span>';

    return \`
      <article class="rcard" style="animation-delay:\${Math.min(idx * 0.04, 0.28)}s">
        <div class="card-head">
          <div>
            <div class="card-title-row">
              <span>\${esc(d.device_model || 'Устройство')}</span>
              \${statusPill}
              <span class="pill pill-blue">Владелец: \${esc(u.name)}</span>
              \${u.invite_label ? '<span class="pill">' + esc(u.invite_label) + '</span>' : ''}
            </div>
            <div class="card-sub">\${esc([d.device_os, d.os_version].filter(Boolean).join(' ') || 'ОС не указана')} · До \${fmtDate(u.expires_at)}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn \${u.status === 'active' ? '' : 'btn-ok'} btn-sm" data-action="toggle-user" data-id="\${u.id}" data-status="\${u.status === 'active' ? 'suspended' : 'active'}">
              \${u.status === 'active' ? 'Отключить доступ' : 'Включить доступ'}
            </button>
            <button class="btn btn-danger btn-sm" data-action="delete-device" data-id="\${d.id}">Удалить устройство</button>
          </div>
        </div>

        <div class="info-grid">
          <div class="info-tile"><div class="info-k">Уникальный HWID</div><div class="info-v mono">\${esc(d.hwid)}</div></div>
          <div class="info-tile"><div class="info-k">Приложение (User-Agent)</div><div class="info-v mono">\${esc(d.app_ua || '—')}</div></div>
          <div class="info-tile"><div class="info-k">IP и локация</div><div class="info-v mono">\${esc([d.last_ip, d.geo].filter(Boolean).join(' · ') || 'Локально')}</div></div>
          <div class="info-tile"><div class="info-k">Первый / последний вход</div><div class="info-v num">\${fmtDate(d.first_seen_at)}<br/>\${fmtDate(d.last_seen_at)}</div></div>
        </div>

        <div class="link-strip">
          <div class="link-str mono" title="\${esc(subUrl)}">\${esc(subUrl)}</div>
          <button class="btn btn-primary btn-sm" data-action="copy" data-val="\${esc(subUrl)}" data-msg="Ссылка подписки скопирована">Копировать ссылку</button>
          <button class="btn btn-sm" data-action="copy" data-val="\${esc(d.hwid)}" data-msg="HWID скопирован">Копировать HWID</button>
          <a class="btn btn-sm" href="\${esc(subUrl)}" target="_blank">Открыть</a>
        </div>
      </article>
    \`;
  }).join('');
}

function renderInvites() {
  const container = document.getElementById('inviteList');
  const origin = location.origin;
  if (!state.invites.length) {
    container.innerHTML = '<div class="rcard empty">Общих ссылок пока нет. Нажмите «Создать общую ссылку».</div>';
    return;
  }

  container.innerHTML = state.invites.map((inv, idx) => {
    const joinUrl = origin + '/join/' + inv.code;
    const usesText = inv.max_uses > 0 ? (inv.used_count + ' / ' + inv.max_uses) : (inv.used_count + ' / ∞');
    const daysText = inv.default_days > 0 ? (inv.default_days + ' дн.') : 'Бессрочно';
    const devText = inv.max_devices_per_user > 0 ? (inv.max_devices_per_user + ' устр.') : 'Безлимит';
    return \`
      <article class="rcard" style="animation-delay:\${Math.min(idx * 0.04, 0.28)}s">
        <div class="card-head">
          <div class="card-title-row">
            <span>\${esc(inv.label)}</span>
            <span class="pill \${inv.enabled ? 'pill-ok' : 'pill-bad'}"><span class="dot \${inv.enabled ? 'dot-ok' : 'dot-bad'}"></span>\${inv.enabled ? 'Активна' : 'Выключена'}</span>
            <span class="pill">\${inv.auto_approve ? 'Авто-доступ' : 'По одобрению'}</span>
          </div>
          <div class="num" style="font-size:13px;color:var(--muted);">Активаций: <strong style="color:var(--text)">\${usesText}</strong></div>
        </div>

        <div class="meta-row num">
          <span>Срок: <b>\${daysText}</b></span>
          <span>Лимит: <b>\${devText}</b></span>
          <span>Создана: <b>\${fmtDate(inv.created_at)}</b></span>
        </div>

        <div class="link-strip">
          <div class="link-str mono" title="\${esc(joinUrl)}">\${esc(joinUrl)}</div>
          <button class="btn btn-primary btn-sm" data-action="copy" data-val="\${esc(joinUrl)}" data-msg="Общая ссылка скопирована">Копировать</button>
          <a class="btn btn-sm" href="\${esc(joinUrl)}" target="_blank">Открыть</a>
        </div>

        <div class="link-strip" style="margin-top:8px;padding:6px 8px 6px 10px;">
          <input class="input" style="height:32px;background:transparent;border:none;padding:0 6px;flex:1;min-width:150px;" id="namedInv-\${inv.id}" placeholder="Для кого (напр. Макс) — необязательно" />
          <button class="btn btn-blue btn-sm" data-action="copy-named-invite" data-id="\${inv.id}" data-url="\${esc(joinUrl)}">Копировать именную</button>
        </div>

        <div class="actions-row">
          <button class="btn btn-sm" data-action="toggle-invite" data-id="\${inv.id}" data-enabled="\${!inv.enabled}">\${inv.enabled ? 'Приостановить' : 'Включить'}</button>
          <button class="btn btn-sm" data-action="toggle-invite-approve" data-id="\${inv.id}" data-approve="\${!inv.auto_approve}">\${inv.auto_approve ? 'Включить одобрение' : 'Включить авто-доступ'}</button>
          <button class="btn btn-danger btn-sm" data-action="delete-invite" data-id="\${inv.id}">Удалить</button>
        </div>
      </article>
    \`;
  }).join('');
}

function renderLogs() {
  const mapOutcome = {
    ok: ['OK', 'pill-ok'],
    invite_claimed: ['Новый профиль', 'pill-blue'],
    expired: ['Истёк', 'pill-warn'],
    suspended: ['Отключён', 'pill-bad'],
    device_limit: ['Лимит устр.', 'pill-bad'],
    hwid_required: ['Нет HWID', 'pill-warn'],
    not_found: ['Не найден', 'pill-bad'],
    upstream_error: ['Ошибка Alius', 'pill-bad'],
  };
  const filter = document.getElementById('logFilter').value;
  const rows = state.logs.filter(l => {
    if (filter === 'device_limit') return l.outcome === 'device_limit';
    if (filter === 'errors') return l.outcome !== 'ok' && l.outcome !== 'invite_claimed';
    return true;
  });
  const body = document.getElementById('logsBody');
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty">Записей пока нет</td></tr>';
    return;
  }
  body.innerHTML = rows.map(l => {
    const [label, cls] = mapOutcome[l.outcome] || [l.outcome, ''];
    return \`<tr>
      <td class="num" style="white-space:nowrap;color:var(--muted);">\${fmtDate(l.created_at)}</td>
      <td style="font-weight:500;">\${esc(l.user_name || l.token || '—')}</td>
      <td><span class="pill \${cls}">\${label}</span></td>
      <td class="mono" style="font-size:12px;">\${esc(l.device_info || '')}\${l.hwid ? '<div style="color:var(--dim);margin-top:2px;">' + esc(l.hwid.slice(0, 22)) + '</div>' : ''}</td>
      <td class="mono" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);" title="\${esc(l.user_agent)}">\${esc(l.user_agent || '—')}</td>
      <td class="mono" style="font-size:12px;color:var(--muted);">\${esc([l.ip, l.geo].filter(Boolean).join(' · ') || '—')}</td>
    </tr>\`;
  }).join('');
}

function openEditUser(userId) {
  const u = state.users.find(x => x.id === userId);
  if (!u) return;
  document.getElementById('modalTitle').textContent = 'Редактировать: ' + u.name;
  document.getElementById('editUserId').value = String(u.id);
  document.getElementById('fName').value = u.name;
  document.getElementById('fNote').value = u.note || '';
  document.getElementById('fMaxDevices').value = u.max_devices;
  document.getElementById('fTrafficGb').value = u.traffic_limit_gb || 0;
  document.getElementById('fStatus').value = u.status;
  document.getElementById('fExpires').value = toDatetimeLocal(u.expires_at);
  document.getElementById('fProfileTitle').value = u.profile_title || '';
  document.getElementById('fRequireHwid').checked = !!u.require_hwid;
  document.getElementById('userModalBg').classList.remove('hidden');
}

// Single delegated click handler — zero inline onclick quoting bugs!
document.getElementById('mainRoot').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = Number(btn.dataset.id || 0);

  try {
    if (action === 'copy') {
      await copyText(btn.dataset.val || '', btn.dataset.msg || 'Скопировано');
    } else if (action === 'toggle-devices') {
      if (expandedDevices.has(id)) expandedDevices.delete(id);
      else expandedDevices.add(id);
      renderUsers();
    } else if (action === 'delete-device') {
      if (!confirm('Удалить это устройство?')) return;
      await api('/api/admin/devices/' + id, { method: 'DELETE' });
      toast('Устройство удалено');
      await loadDashboard();
    } else if (action === 'clear-devices') {
      if (!confirm('Сбросить все устройства этого пользователя?')) return;
      await api('/api/admin/users/' + id + '/devices', { method: 'DELETE' });
      toast('Устройства сброшены');
      await loadDashboard();
    } else if (action === 'toggle-user') {
      const status = btn.dataset.status;
      await api('/api/admin/users/' + id, { method: 'PATCH', body: JSON.stringify({ status }) });
      toast(status === 'active' ? 'Подписка включена' : 'Подписка отключена');
      await loadDashboard();
    } else if (action === 'extend-user') {
      await api('/api/admin/users/' + id + '/extend', { method: 'POST', body: JSON.stringify({ days: 30 }) });
      toast('Продлено на 30 дней');
      await loadDashboard();
    } else if (action === 'rotate-token') {
      const u = state.users.find(x => x.id === id);
      if (!confirm('Перевыпустить ссылку для «' + (u ? u.name : id) + '»? Старая перестанет работать.')) return;
      await api('/api/admin/users/' + id + '/rotate-token', { method: 'POST' });
      toast('Токен обновлён');
      await loadDashboard();
    } else if (action === 'copy-named-invite') {
      const inp = document.getElementById('namedInv-' + id);
      const nameVal = inp ? inp.value.trim() : '';
      const baseJoin = btn.dataset.url || '';
      const finalUrl = nameVal ? baseJoin + '?n=' + encodeURIComponent(nameVal) : baseJoin;
      await copyText(finalUrl, nameVal ? 'Именная ссылка для «' + nameVal + '» скопирована' : 'Общая ссылка скопирована');
    } else if (action === 'rename-user') {
      const u = state.users.find(x => x.id === id);
      const nextName = prompt('Как подписать этого друга?', u ? u.name : '');
      if (nextName === null || !nextName.trim()) return;
      await api('/api/admin/users/' + id, { method: 'PATCH', body: JSON.stringify({ name: nextName.trim() }) });
      toast('Имя обновлено');
      await loadDashboard();
    } else if (action === 'edit-user') {
      openEditUser(id);
    } else if (action === 'delete-user') {
      const u = state.users.find(x => x.id === id);
      if (!confirm('Удалить подписку «' + (u ? u.name : id) + '»?')) return;
      await api('/api/admin/users/' + id, { method: 'DELETE' });
      toast('Подписка удалена');
      await loadDashboard();
    } else if (action === 'toggle-invite') {
      const enabled = btn.dataset.enabled === 'true';
      await api('/api/admin/invites/' + id, { method: 'PATCH', body: JSON.stringify({ enabled }) });
      toast(enabled ? 'Ссылка включена' : 'Ссылка приостановлена');
      await loadDashboard();
    } else if (action === 'toggle-invite-approve') {
      const auto_approve = btn.dataset.approve === 'true';
      await api('/api/admin/invites/' + id, { method: 'PATCH', body: JSON.stringify({ auto_approve }) });
      toast(auto_approve ? 'Включён авто-доступ' : 'Включён режим одобрения');
      await loadDashboard();
    } else if (action === 'delete-invite') {
      const inv = state.invites.find(x => x.id === id);
      if (!confirm('Удалить общую ссылку «' + (inv ? inv.label : id) + '»?')) return;
      await api('/api/admin/invites/' + id, { method: 'DELETE' });
      toast('Общая ссылка удалена');
      await loadDashboard();
    }
  } catch (err) {
    toast(err.message, 'bad');
  }
});

// Modals & forms
document.getElementById('btnAddUser').addEventListener('click', () => {
  document.getElementById('modalTitle').textContent = 'Новый пользователь';
  document.getElementById('editUserId').value = '';
  document.getElementById('fName').value = '';
  document.getElementById('fNote').value = '';
  document.getElementById('fMaxDevices').value = '1';
  document.getElementById('fTrafficGb').value = '0';
  document.getElementById('fStatus').value = 'active';
  document.getElementById('fExpires').value = toDatetimeLocal(Math.floor(Date.now()/1000) + 30*86400);
  document.getElementById('fProfileTitle').value = '';
  document.getElementById('fRequireHwid').checked = false;
  document.getElementById('userModalBg').classList.remove('hidden');
});

document.getElementById('btnCloseModal').addEventListener('click', () => {
  document.getElementById('userModalBg').classList.add('hidden');
});

document.getElementById('btnAddInvite').addEventListener('click', () => {
  document.getElementById('invLabel').value = '';
  document.getElementById('invCode').value = '';
  document.getElementById('invDays').value = '30';
  document.getElementById('invMaxDev').value = '1';
  document.getElementById('invMaxUses').value = '0';
  document.getElementById('invAutoApprove').checked = true;
  document.getElementById('invRequireHwid').checked = false;
  document.getElementById('inviteModalBg').classList.remove('hidden');
});

document.getElementById('btnCloseInviteModal').addEventListener('click', () => {
  document.getElementById('inviteModalBg').classList.add('hidden');
});

document.getElementById('inviteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/admin/invites', {
      method: 'POST',
      body: JSON.stringify({
        label: document.getElementById('invLabel').value.trim(),
        code: document.getElementById('invCode').value.trim(),
        default_days: Number(document.getElementById('invDays').value) || 0,
        max_devices_per_user: Number(document.getElementById('invMaxDev').value) || 0,
        max_uses: Number(document.getElementById('invMaxUses').value) || 0,
        auto_approve: document.getElementById('invAutoApprove').checked,
        require_hwid: document.getElementById('invRequireHwid').checked ? 1 : 0,
      }),
    });
    document.getElementById('inviteModalBg').classList.add('hidden');
    toast('Общая ссылка создана');
    await loadDashboard();
  } catch (err) { toast(err.message, 'bad'); }
});

document.querySelectorAll('[data-preset-days]').forEach(btn => {
  btn.addEventListener('click', () => {
    const days = Number(btn.dataset.presetDays);
    if (days === 0) document.getElementById('fExpires').value = '';
    else document.getElementById('fExpires').value = toDatetimeLocal(Math.floor(Date.now()/1000) + days*86400);
  });
});

document.getElementById('userForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editUserId').value;
  const expRaw = document.getElementById('fExpires').value;
  const expires_at = expRaw ? Math.floor(new Date(expRaw).getTime() / 1000) : null;
  const payload = {
    name: document.getElementById('fName').value.trim(),
    note: document.getElementById('fNote').value.trim(),
    max_devices: Number(document.getElementById('fMaxDevices').value) || 0,
    traffic_limit_gb: Number(document.getElementById('fTrafficGb').value) || 0,
    status: document.getElementById('fStatus').value,
    expires_at,
    profile_title: document.getElementById('fProfileTitle').value.trim(),
    require_hwid: document.getElementById('fRequireHwid').checked ? 1 : 0,
  };
  try {
    if (id) {
      await api('/api/admin/users/' + id, { method: 'PATCH', body: JSON.stringify(payload) });
      toast('Сохранено');
    } else {
      await api('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) });
      toast('Пользователь добавлен');
    }
    document.getElementById('userModalBg').classList.add('hidden');
    await loadDashboard();
  } catch (err) { toast(err.message, 'bad'); }
});

document.getElementById('btnToggleUrl').addEventListener('click', (e) => {
  const inp = document.getElementById('setUpstreamUrl');
  const isMasked = inp.classList.toggle('masked');
  e.currentTarget.textContent = isMasked ? 'Показать' : 'Скрыть';
});

document.getElementById('settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        upstream_url: document.getElementById('setUpstreamUrl').value.trim(),
        brand_name: document.getElementById('setBrandName').value.trim(),
        support_url: document.getElementById('setSupportUrl').value.trim(),
        traffic_mode: document.getElementById('setTrafficMode').value,
        default_traffic_gb: Number(document.getElementById('setDefaultGb').value) || 0,
        update_interval_hours: Number(document.getElementById('setUpdateHours').value) || 1,
        cache_ttl_seconds: Number(document.getElementById('setCacheTtl').value) || 0,
        upstream_user_agent: document.getElementById('setUpstreamUa').value.trim() || 'Happ/2.0',
        upstream_fixed_hwid: document.getElementById('setUpstreamHwid').value.trim(),
        hide_settings: document.getElementById('setHideSettings').checked,
        force_hwid: document.getElementById('setForceHwid').checked,
        wipe_on_revoke: document.getElementById('setWipeOnRevoke').checked,
        require_hwid_global: document.getElementById('setRequireHwidGlobal').checked,
      }),
    });
    toast('Настройки сохранены');
    await loadDashboard();
  } catch (err) { toast(err.message, 'bad'); }
});

document.getElementById('btnTestUpstream').addEventListener('click', async () => {
  const out = document.getElementById('testResult');
  out.textContent = 'Проверка...';
  try {
    const res = await api('/api/admin/upstream/test', {
      method: 'POST',
      body: JSON.stringify({
        upstream_url: document.getElementById('setUpstreamUrl').value.trim(),
        upstream_user_agent: document.getElementById('setUpstreamUa').value.trim() || 'Happ/2.0',
      }),
    });
    let trafficText = 'трафик в заголовках не передан';
    if (res.traffic && res.traffic.total > 0) {
      trafficText = 'трафик Alius: ' + fmtGb(res.traffic.upload + res.traffic.download) + ' / ' + fmtGb(res.traffic.total);
    }
    out.innerHTML = '<span style="color:#5AE27B">OK · серверов: ' + res.serverCount + ' · ' + esc(trafficText) + '</span>';
  } catch (err) {
    out.innerHTML = '<span style="color:#FF6961">' + esc(err.message) + '</span>';
  }
});

document.getElementById('btnClearCache').addEventListener('click', async () => {
  try {
    await api('/api/admin/upstream/clear-cache', { method: 'POST' });
    toast('Кэш сброшен');
  } catch (err) { toast(err.message, 'bad'); }
});

document.querySelectorAll('#navTabs .tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('#navTabs .tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const target = tab.dataset.tab;
    ['users', 'devices', 'invites', 'settings', 'logs'].forEach(name => {
      document.getElementById('tab-' + name).classList.toggle('hidden', name !== target);
    });
  });
});

document.getElementById('searchInput').addEventListener('input', renderUsers);
document.getElementById('statusFilter').addEventListener('change', renderUsers);
document.getElementById('deviceSearch').addEventListener('input', renderAllDevices);
document.getElementById('logFilter').addEventListener('change', renderLogs);
document.getElementById('btnRefresh').addEventListener('click', () => loadDashboard().then(() => toast('Обновлено')));
document.getElementById('btnReloadLogs').addEventListener('click', () => loadDashboard().then(() => toast('Журнал обновлён')));

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('loginError');
  errEl.classList.add('hidden');
  try {
    await api('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        username: document.getElementById('loginUser').value,
        password: document.getElementById('loginPass').value,
      }),
    });
    showApp();
    await loadDashboard();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
});

document.getElementById('btnLogout').addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' });
  showLogin();
});

(async () => {
  try {
    await api('/api/admin/me');
    showApp();
    await loadDashboard();
  } catch {
    showLogin();
  }
})();
</script>
</body>
</html>`;
}
