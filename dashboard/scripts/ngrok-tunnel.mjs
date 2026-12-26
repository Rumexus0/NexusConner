#!/usr/bin/env node
/**
 * ============================================================================
 * NEXUS DASHBOARD - NGROK TUNEL YONETICISI
 * ============================================================================
 *
 * Yaptigi isler:
 *   1) dashboard/.env.local (ve gerekirse kok .env) icinden ngrok ayarlarini okur
 *   2) ngrok tunelini baslatir (statik domain varsa onu kullanir)
 *   3) ngrok yerel API'sinden gercek public URL'i alir
 *   4) Next.js sunucusunu SITE_URL / DISCORD_REDIRECT_URI enjekte ederek baslatir
 *
 * Kullanim:
 *   npm run tunnel              -> ngrok + Next.js
 *   npm run tunnel:only         -> sadece ngrok (Next zaten calisiyorsa)
 *   npm run tunnel -- --dev     -> ngrok + next dev
 *   npm run tunnel -- --no-tunnel -> ngrok olmadan sadece Next.js
 *
 * Gerekli env degiskenleri (dashboard/.env.local):
 *   NGROK_AUTHTOKEN=...                  (zorunlu, ngrok hesabindan)
 *   NGROK_DOMAIN=xxx.ngrok-free.app      (onerilir, statik domain)
 *   NGROK_BIN=C:\yol\ngrok.exe            (opsiyonel)
 *   SITE_URL=https://xxx.ngrok-free.app   (opsiyonel, tunel URL'i otomatik yazilir)
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DASHBOARD_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(DASHBOARD_DIR, '..');

const NGROK_API_URL = 'http://127.0.0.1:4040/api/tunnels';
const flags = new Set(process.argv.slice(2).filter((arg) => arg.startsWith('--')));

const TUNNEL_ONLY = flags.has('--tunnel-only') || flags.has('--no-site');
const FORCE_DEV = flags.has('--dev');
const NO_TUNNEL = flags.has('--no-tunnel');

let siteChild = null;
let ngrokChild = null;
let shuttingDown = false;

function log(scope, message) {
  console.log(`[${scope}] ${message}`);
}

function fail(message) {
  console.error(`[nexus] HATA: ${message}`);
  process.exit(1);
}

function printHelp() {
  console.log(`
Nexus ngrok tunel yoneticisi

  npm run tunnel                 ngrok + Next.js (onerilen)
  npm run tunnel:only            sadece ngrok tuneli
  npm run tunnel -- --dev        ngrok + next dev
  npm run tunnel -- --no-tunnel  ngrok olmadan Next.js

Ayarlar: dashboard/.env.local
  NGROK_AUTHTOKEN   ngrok hesabindan alinan authtoken
  NGROK_DOMAIN      statik ngrok domaini (or: benim-site.ngrok-free.app)
  NGROK_BIN         ngrok.exe yolu (opsiyonel)
`);
}

/* ─── .env dosyalarini yukle (ek bagimlilik yok) ───────────────────────── */

function parseEnvFile(file) {
  const result = {};
  if (!fs.existsSync(file)) return result;

  const content = fs.readFileSync(file, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eq = line.indexOf('=');
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

function loadEnvFiles() {
  // Sonraki dosya oncekini ezer; gercek ortam degiskenleri her zaman kazanir.
  const files = [
    path.join(ROOT_DIR, '.env'),
    path.join(DASHBOARD_DIR, '.env'),
    path.join(DASHBOARD_DIR, '.env.local'),
  ];

  const merged = {};
  for (const file of files) Object.assign(merged, parseEnvFile(file));

  for (const [key, value] of Object.entries(merged)) {
    if (process.env[key] === undefined || process.env[key] === '') {
      process.env[key] = value;
    }
  }
}

function normalizeHost(value) {
  if (!value) return null;
  const host = String(value)
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/\/+$/, '');
  return host || null;
}

function resolveNgrokBin() {
  if (process.env.NGROK_BIN && fs.existsSync(process.env.NGROK_BIN)) {
    return process.env.NGROK_BIN;
  }

  const localBinary = path.join(
    ROOT_DIR,
    process.platform === 'win32' ? 'ngrok.exe' : 'ngrok'
  );
  if (fs.existsSync(localBinary)) return localBinary;

  return 'ngrok';
}

/* ─── ngrok agent API ──────────────────────────────────────────────────── */

async function listTunnels() {
  try {
    const response = await fetch(NGROK_API_URL, {
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data.tunnels) ? data.tunnels : [];
  } catch {
    return [];
  }
}

function pickTunnel(tunnels, port) {
  const matches = tunnels.filter((tunnel) => {
    const address = String(tunnel?.config?.addr || tunnel?.forwards_to || '');
    return address.endsWith(`:${port}`) || address.includes(`:${port}/`);
  });

  const candidates = matches.length > 0 ? matches : tunnels;
  return (
    candidates.find((tunnel) =>
      String(tunnel?.public_url || '').startsWith('https://')
    ) || candidates[0] || null
  );
}

async function waitForTunnel(port, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const tunnel = pickTunnel(await listTunnels(), port);
    if (tunnel?.public_url) return tunnel;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(
    'ngrok tuneli 30 saniye icinde acilmadi. NGROK_AUTHTOKEN ve NGROK_DOMAIN degerlerini kontrol edin.'
  );
}

function startNgrok(port, domain, authtoken) {
  const args = [
    'http',
    String(port),
    '--log=stdout',
    '--log-format=logfmt',
    '--log-level=info',
  ];

  if (domain) args.push(`--url=https://${domain}`);

  const childEnv = { ...process.env };
  if (authtoken) childEnv.NGROK_AUTHTOKEN = authtoken;

  log('ngrok', `Baslatiliyor: ${domain ? `https://${domain}` : 'rastgele URL'} -> localhost:${port}`);

  const child = spawn(resolveNgrokBin(), args, {
    cwd: ROOT_DIR,
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const pipeLines = (stream) => {
    let buffer = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        log('ngrok', line.trim());
      }
    });
  };

  pipeLines(child.stdout);
  pipeLines(child.stderr);

  child.on('error', (error) => {
    log('ngrok', `Calistirilamadi: ${error.message}`);
  });

  return child;
}

/* ─── Next.js ──────────────────────────────────────────────────────────── */

async function isPortInUse(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}`, {
      signal: AbortSignal.timeout(1200),
    });
    return response.status < 500;
  } catch {
    return false;
  }
}

function startSite(port, siteUrl, redirectUri, publicUrl) {
  const hasBuild = fs.existsSync(path.join(DASHBOARD_DIR, '.next', 'BUILD_ID'));
  const mode = FORCE_DEV || !hasBuild ? 'dev' : 'start';

  const env = {
    ...process.env,
    PORT: String(port),
    SITE_URL: siteUrl,
    DISCORD_REDIRECT_URI: redirectUri,
    NEXUS_URL: siteUrl,
  };
  if (publicUrl) env.NGROK_PUBLIC_URL = publicUrl;

  log('next', `next ${mode} baslatiliyor (port ${port})`);

  const nextBin = path.join(
    DASHBOARD_DIR,
    'node_modules',
    'next',
    'dist',
    'bin',
    'next'
  );

  if (fs.existsSync(nextBin)) {
    return spawn(process.execPath, [nextBin, mode], {
      cwd: DASHBOARD_DIR,
      stdio: 'inherit',
      env,
    });
  }

  const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  return spawn(npmCommand, ['run', mode], {
    cwd: DASHBOARD_DIR,
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32',
  });
}

/* ─── Kapatma ──────────────────────────────────────────────────────────── */

function killTree(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;

  try {
    if (process.platform === 'win32' && child.pid) {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // Sessizce yut; kapanis sirasinda hata gostermenin faydasi yok.
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  killTree(siteChild);
  killTree(ngrokChild);
  process.exit(exitCode);
}

process.on('SIGINT', () => {
  log('nexus', 'Kapatiliyor...');
  shutdown(0);
});
process.on('SIGTERM', () => shutdown(0));

/* ─── Ana akis ─────────────────────────────────────────────────────────── */

async function main() {
  if (flags.has('--help') || flags.has('-h')) {
    printHelp();
    return;
  }

  loadEnvFiles();

  const port = Number(process.env.PORT || 3000);
  const authtoken = (process.env.NGROK_AUTHTOKEN || '').trim();
  const domain = normalizeHost(process.env.NGROK_DOMAIN);

  if (!process.env.PORT) process.env.PORT = String(port);

  if (NO_TUNNEL) {
    const siteUrl = (process.env.SITE_URL || `http://localhost:${port}`).replace(/\/+$/, '');
    const redirectUri = `${siteUrl}/api/auth/callback`;

    if (await isPortInUse(port)) {
      fail(`Port ${port} zaten kullanimda. Mevcut sunucuyu kapatip tekrar deneyin.`);
    }

    siteChild = startSite(port, siteUrl, redirectUri, null);
    const code = await new Promise((resolve) => siteChild.once('exit', resolve));
    shutdown(typeof code === 'number' ? code : 0);
    return;
  }

  if (!authtoken) {
    log(
      'ngrok',
      'NGROK_AUTHTOKEN bos. ngrok global config dosyasindaki token denenecek.'
    );
  }

  // Ayni port icin acik bir tunel varsa yeniden kullan.
  let tunnel = pickTunnel(await listTunnels(), port);

  if (tunnel?.public_url) {
    log('ngrok', `Mevcut tunel bulundu, yeniden kullaniliyor: ${tunnel.public_url}`);
  } else {
    ngrokChild = startNgrok(port, domain, authtoken);

    tunnel = await Promise.race([
      waitForTunnel(port),
      new Promise((_, reject) => {
        ngrokChild.once('exit', (code) => {
          reject(
            new Error(
              `ngrok baslatilamadi (cikis kodu ${code}). ` +
                'NGROK_AUTHTOKEN gecerli mi ve NGROK_DOMAIN size ait mi kontrol edin.'
            )
          );
        });
      }),
    ]);
  }

  const publicUrl = String(tunnel.public_url).replace(/\/+$/, '');
  const publicHost = normalizeHost(publicUrl);
  const siteUrl = publicUrl;
  const redirectUri = `${siteUrl}/api/auth/callback`;

  if (domain && publicHost !== domain) {
    log(
      'ngrok',
      `UYARI: NGROK_DOMAIN (${domain}) ile gercek tunel adresi (${publicHost}) farkli.`
    );
  }

  if (!domain) {
    log(
      'ngrok',
      'UYARI: Statik domain tanimli degil. URL her baslatmada degisir; Discord OAuth2 redirect adresini de guncellemeniz gerekir.'
    );
  }

  console.log('');
  console.log('================================================================');
  console.log('  NEXUS NGROK TUNELI HAZIR');
  console.log('================================================================');
  console.log(`  Yerel            : http://localhost:${port}`);
  console.log(`  Public           : ${publicUrl}`);
  console.log(`  OAuth callback   : ${redirectUri}`);
  console.log('');
  console.log('  Discord Developer Portal > OAuth2 > Redirects');
  console.log('  alanina yukaridaki OAuth callback adresini ekleyin.');
  console.log('================================================================');
  console.log('');

  if (TUNNEL_ONLY) {
    if (!ngrokChild) {
      log('ngrok', 'Tunel zaten calisiyor. Bu pencere kapatilabilir.');
      return;
    }
    log('ngrok', 'Tunel calisiyor. Kapatmak icin Ctrl+C kullanin.');
    await new Promise((resolve) => ngrokChild.once('exit', resolve));
    return;
  }

  if (await isPortInUse(port)) {
    fail(
      `Port ${port} zaten kullanimda. Once mevcut dashboard sunucusunu kapatip tekrar deneyin ` +
        '(veya sadece tunel icin: npm run tunnel:only).'
    );
  }

  siteChild = startSite(port, siteUrl, redirectUri, publicUrl);

  const exitCode = await new Promise((resolve) => {
    siteChild.once('exit', (code) => resolve(typeof code === 'number' ? code : 0));
  });

  log('next', `Sunucu kapandi (kod ${exitCode}).`);
  shutdown(exitCode);
}

main().catch((error) => {
  console.error(`[nexus] HATA: ${error.message}`);
  killTree(siteChild);
  killTree(ngrokChild);
  process.exit(1);
});
