module.exports = {
  apps: [
    {
      name: "nexus-bot",
      script: "dist/index.js",
      watch: false,
      autorestart: true,
      max_memory_restart: "800M",
      env: {
        NODE_ENV: "production",
      }
    },
    {
      // NexusMusic botu (dashboard MUSIC_DB_PATH bunu okur).
      // NexusMusic klasoru yoksa bu blogu silmeye gerek yok; PM2 sadece bu app'i hata verir,
      // deploy.sh klasor kontrolu ile otomatik atlar.
      name: "nexus-music",
      script: "dist/index.js",
      cwd: "./NexusMusic",
      watch: false,
      autorestart: true,
      max_memory_restart: "800M",
      env: {
        NODE_ENV: "production",
      }
    },
    {
      name: "nexus-dashboard",
      script: "npm",
      args: "start",
      cwd: "./dashboard", // Dashboard klasöründe çalıştırır
      watch: false,
      autorestart: true,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        // DISCORD_REDIRECT_URI ve SITE_URL dashboard/.env.local icinde tanimlidir.
        // VDS/domain icin ornek: SITE_URL=https://senindomain.com
      }
    }
  ]
};
