import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { nodeHandler } from './api/index';

// Load .env if present (zero dependencies)
const envPath = join(process.cwd(), '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

if (!process.env.ADMIN_PASSWORD) {
  process.env.ADMIN_PASSWORD = 'changeme123';
}

const PORT = Number(process.env.PORT || 3000);
const server = createServer((req, res) => {
  nodeHandler(req, res).catch((err) => {
    console.error(err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n🚀 AliusProxy запущен локально:`);
  console.log(`   Админка: http://127.0.0.1:${PORT}/admin`);
  console.log(`   Логин:   ${process.env.ADMIN_USERNAME || 'admin'}`);
  console.log(`   Пароль:  ${process.env.ADMIN_PASSWORD}\n`);
});
