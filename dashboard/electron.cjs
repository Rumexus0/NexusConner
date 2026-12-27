const { app, BrowserWindow, shell, session, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const { spawn } = require('child_process');

let mainWindow;
let splashWindow;
let serverProcess = null;
let rpcClient = null;
let rpcClientId = null;
let rpcActive = false;

function buildRpcActivity(cfg) {
  const activity = {};
  if (cfg.details && String(cfg.details).trim()) activity.details = String(cfg.details).trim();
  if (cfg.state && String(cfg.state).trim()) activity.state = String(cfg.state).trim();
  if (cfg.largeImage && String(cfg.largeImage).trim()) activity.largeImageKey = String(cfg.largeImage).trim();
  if (cfg.largeText && String(cfg.largeText).trim()) activity.largeImageText = String(cfg.largeText).trim();
  if (cfg.smallImage && String(cfg.smallImage).trim()) activity.smallImageKey = String(cfg.smallImage).trim();
  if (cfg.smallText && String(cfg.smallText).trim()) activity.smallImageText = String(cfg.smallText).trim();

  if (cfg.partyEnabled && Number(cfg.partyMax) > 0) {
    const max = Math.max(1, Number(cfg.partyMax));
    const size = Math.max(1, Math.min(Number(cfg.partySize) || 1, max));
    activity.partySize = size;
    activity.partyMax = max;
  }

  if (Array.isArray(cfg.buttons)) {
    const valid = cfg.buttons
      .filter((b) => b && String(b.label || '').trim() && /^https?:\/\//i.test(String(b.url || '').trim()))
      .slice(0, 2)
      .map((b) => ({ label: String(b.label).trim().slice(0, 32), url: String(b.url).trim() }));
    if (valid.length > 0) activity.buttons = valid;
  }

  if (cfg.timerMode === 'elapsed') {
    activity.startTimestamp = Date.now();
  } else if (cfg.timerMode === 'custom_elapsed') {
    const offsetSec =
      Math.max(0, Number(cfg.customHours) || 0) * 3600 +
      Math.max(0, Number(cfg.customMinutes) || 0) * 60 +
      Math.max(0, Number(cfg.customSeconds) || 0);
    activity.startTimestamp = Date.now() - offsetSec * 1000;
  } else if (cfg.timerMode === 'countdown') {
    activity.endTimestamp = Date.now() + Math.max(1, Number(cfg.countdownMinutes) || 1) * 60 * 1000;
  }

  return activity;
}

async function destroyRpcClient() {
  if (rpcClient) {
    try { await rpcClient.clearActivity(); } catch {}
    try { await rpcClient.destroy(); } catch {}
  }
  rpcClient = null;
  rpcClientId = null;
  rpcActive = false;
}

ipcMain.handle('nexus-rpc:status', () => ({
  active: rpcActive,
  clientId: rpcClientId,
}));

ipcMain.handle('nexus-rpc:clear', async () => {
  await destroyRpcClient();
  return { ok: true, active: false };
});

ipcMain.handle('nexus-rpc:set', async (_event, cfg) => {
  try {
    const clientId = String(cfg?.clientId || '').trim();
    if (!clientId) {
      return { ok: false, error: 'Lütfen bir Application / Client ID girin.' };
    }

    const RPC = require('discord-rpc');
    if (!rpcClient || rpcClientId !== clientId) {
      await destroyRpcClient();
      const client = new RPC.Client({ transport: 'ipc' });
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Discord Masaüstü bağlantısı zaman aşımına uğradı. Discord açık mı?')), 8000);
        client.once('ready', () => {
          clearTimeout(timeout);
          resolve();
        });
        client.login({ clientId }).catch((err) => {
          clearTimeout(timeout);
          reject(err);
        });
      });
      rpcClient = client;
      rpcClientId = clientId;
    }

    const activity = buildRpcActivity(cfg);
    await rpcClient.setActivity(activity);
    rpcActive = true;
    return { ok: true, active: true, clientId };
  } catch (err) {
    await destroyRpcClient();
    return { ok: false, error: err?.message || 'Discord RPC bağlantısı kurulamadı.' };
  }
});

// ─── .env.local / .env yükle (paketlenmemiş uygulama için) ───
function loadEnvFile(file) {
  try {
    if (!fs.existsSync(file)) return;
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
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    // Env dosyası okunamazsa varsayılanlarla devam et.
  }
}

loadEnvFile(path.join(__dirname, '.env.local'));
loadEnvFile(path.join(__dirname, '.env'));

function normalizeHost(value) {
  if (!value) return null;
  const host = String(value)
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/\/.*$/, '');
  return host || null;
}

const envSiteUrl = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');
const envNgrokHost = normalizeHost(process.env.NGROK_DOMAIN);
const DEFAULT_PRODUCTION_URL = envNgrokHost
  ? `https://${envNgrokHost}`
  : 'https://nexusconner.vercel.app';

// Production live URL (for public distribution) and local dev fallback
const PRODUCTION_URL = (
  process.env.NEXUS_URL ||
  envSiteUrl ||
  DEFAULT_PRODUCTION_URL
).replace(/\/+$/, '');
const LOCAL_URL = 'http://localhost:3000';

// ─── Performance: Enable hardware acceleration flags ───
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-hardware-overlays', 'single-fullscreen,single-on-top');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

// Ensure single instance
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function checkServerReady(url, timeoutMs = 25000) {
  const startTime = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      const client = url.startsWith('https') ? https : http;
      client.get(url, { headers: { 'ngrok-skip-browser-warning': '69420', 'User-Agent': 'NexusAppClient/1.0' } }, (res) => {
        if (res.statusCode >= 200 && res.statusCode < 500) {
          resolve(true);
        } else {
          retry();
        }
      }).on('error', () => {
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - startTime > timeoutMs) {
        resolve(false);
      } else {
        setTimeout(check, 400);
      }
    };

    check();
  });
}

async function startServerIfNeeded() {
  if (app.isPackaged) {
    // In packaged app, we connect directly to the live production server
    return;
  }

  const isRunning = await checkServerReady(LOCAL_URL, 1500);
  if (!isRunning) {
    const hasBuild = fs.existsSync(path.join(__dirname, '.next', 'BUILD_ID'));
    const startScript = hasBuild ? 'start' : 'dev';
    console.log(`[Nexus Electron] Local server not detected, starting Next.js (${startScript})...`);
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    serverProcess = spawn(npmCmd, ['run', startScript], {
      cwd: __dirname,
      shell: true,
      stdio: 'inherit',
    });

    await checkServerReady(LOCAL_URL, 30000);
  }
}

// ─── Splash Screen with loading animation ───
function createSplashScreen() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 320,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    icon: path.join(__dirname, 'public', 'logo.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const splashHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          display: flex; align-items: center; justify-content: center;
          height: 100vh; background: transparent; font-family: 'Segoe UI', system-ui, sans-serif;
          -webkit-app-region: drag; user-select: none; overflow: hidden;
        }
        .container {
          display: flex; flex-direction: column; align-items: center; gap: 24px;
          background: linear-gradient(145deg, rgba(9,11,17,0.97), rgba(17,20,32,0.97));
          border: 1px solid rgba(255,255,255,0.08); border-radius: 20px;
          padding: 48px 56px; backdrop-filter: blur(40px);
          box-shadow: 0 32px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(99,102,241,0.1);
        }
        .logo-wrap {
          position: relative; width: 64px; height: 64px;
        }
        .logo-wrap img {
          width: 64px; height: 64px; border-radius: 14px; position: relative; z-index: 2;
        }
        .logo-glow {
          position: absolute; inset: -8px; border-radius: 20px; z-index: 1;
          background: radial-gradient(circle, rgba(99,102,241,0.25), transparent 70%);
          animation: pulse 2s ease-in-out infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.5; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.1); }
        }
        .title {
          font-size: 18px; font-weight: 700; color: #f1f3f7;
          letter-spacing: -0.3px;
        }
        .loader {
          width: 180px; height: 3px; background: rgba(255,255,255,0.06);
          border-radius: 4px; overflow: hidden; position: relative;
        }
        .loader-bar {
          position: absolute; top: 0; left: -60%; width: 60%; height: 100%;
          background: linear-gradient(90deg, transparent, #6366f1, #818cf8, transparent);
          border-radius: 4px; animation: loading 1.2s ease-in-out infinite;
        }
        @keyframes loading {
          0% { left: -60%; }
          100% { left: 100%; }
        }
        .status {
          font-size: 11px; color: rgba(255,255,255,0.35); font-weight: 500;
          letter-spacing: 0.5px; text-transform: uppercase;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo-wrap">
          <div class="logo-glow"></div>
          <img src="logo.png" alt="Nexus" onerror="this.style.display='none'" />
        </div>
        <div class="title">Nexus Platform</div>
        <div class="loader"><div class="loader-bar"></div></div>
        <div class="status">Bağlanıyor...</div>
      </div>
    </body>
    </html>
  `;

  splashWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(splashHTML)}`);
  splashWindow.center();
  splashWindow.show();
}

async function createWindow() {
  // Show splash screen immediately
  createSplashScreen();

  // ─── Performance: Configure session caching ───
  const ses = session.defaultSession;

  // Bypass ngrok browser warning interstitial screen automatically
  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders['ngrok-skip-browser-warning'] = '69420';
    details.requestHeaders['User-Agent'] = 'NexusAppClient/1.0';
    callback({ cancel: false, requestHeaders: details.requestHeaders });
  });

  // Enable aggressive caching for static assets
  ses.webRequest.onHeadersReceived((details, callback) => {
    const url = details.url || '';
    // Cache static assets (JS, CSS, images, fonts) aggressively
    if (/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff2?|ttf|eot)(\?|$)/i.test(url) || url.includes('/_next/static/')) {
      const responseHeaders = { ...details.responseHeaders };
      responseHeaders['Cache-Control'] = ['public, max-age=31536000, immutable'];
      callback({ cancel: false, responseHeaders });
    } else {
      callback({ cancel: false, responseHeaders: details.responseHeaders });
    }
  });

  await startServerIfNeeded();

  const targetUrl = app.isPackaged ? PRODUCTION_URL : LOCAL_URL;

  // ─── Performance: Preconnect / DNS warmup ───
  try {
    const url = new URL(targetUrl);
    await ses.resolveHost(url.hostname).catch(() => {});
  } catch (e) {}

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    title: 'Nexus Platform',
    backgroundColor: '#090b11',
    icon: path.join(__dirname, 'public', 'logo.ico'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'electron-preload.cjs'),
      // Performance: Enable back-forward cache and V8 cache
      v8CacheOptions: 'bypassHeatCheck',
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  // ─── Performance: Preload the URL while splash is showing ───
  mainWindow.loadURL(targetUrl);

  // When DOM is ready (before all resources loaded), we can transition faster
  mainWindow.webContents.on('dom-ready', () => {
    // Inject preconnect hints for faster sub-resource loading
    mainWindow.webContents.executeJavaScript(`
      try {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = '${targetUrl}';
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);

        const dnsPrefetch = document.createElement('link');
        dnsPrefetch.rel = 'dns-prefetch';
        dnsPrefetch.href = '${targetUrl}';
        document.head.appendChild(dnsPrefetch);
      } catch(e) {}
    `).catch(() => {});
  });

  mainWindow.webContents.on('did-finish-load', () => {
    // Close splash and show main window
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    mainWindow.show();

    // Prefetch common routes in background for instant navigation
    mainWindow.webContents.executeJavaScript(`
      try {
        const routes = ['/dashboard', '/music'];
        routes.forEach(route => {
          const link = document.createElement('link');
          link.rel = 'prefetch';
          link.href = route;
          document.head.appendChild(link);
        });
      } catch(e) {}
    `).catch(() => {});
  });

  // Fallback: if loading takes too long, show the window anyway after 12s
  const splashTimeout = setTimeout(() => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.close();
      splashWindow = null;
    }
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  }, 12000);

  mainWindow.webContents.on('did-finish-load', () => {
    clearTimeout(splashTimeout);
  });

  // Handle Discord OAuth: open auth in system browser, catch callback
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('https://discord.com/api/oauth2/authorize') || url.startsWith('https://discord.com/oauth2/authorize')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  // Handle new window requests
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(PRODUCTION_URL) || url.startsWith(LOCAL_URL)) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (serverProcess) {
      serverProcess.kill();
    }
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('will-quit', () => {
  destroyRpcClient();
  if (serverProcess) {
    serverProcess.kill();
  }
});
