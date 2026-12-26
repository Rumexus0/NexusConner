FROM node:22-bookworm-slim

# Sistem bağımlılıkları: ffmpeg, yt-dlp (python3), better-sqlite3 & canvas build araçları
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    ca-certificates \
    curl \
    build-essential \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
  && pip3 install --no-cache-dir --break-system-packages -U yt-dlp \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 1) Ana bot (NexusConner) bağımlılıkları
COPY package*.json ./
RUN npm install --omit=dev

# 2) Müzik botu (NexusMusic) bağımlılıkları
COPY NexusMusic/package*.json ./NexusMusic/
RUN cd NexusMusic && npm install --omit=dev

# 3) Dashboard API sunucusu bağımlılıkları
COPY dashboard/package*.json ./dashboard/
RUN cd dashboard && npm install

# Proje dosyalarını kopyala
COPY . .

# Next.js production build (Railway üzerinde API + uploads backend olarak çalışır)
RUN cd dashboard && npm run build

# Başlatıcı script yetkisi
RUN chmod +x /app/deploy/start-railway.sh

ENV NODE_ENV=production
EXPOSE 3000

CMD ["/app/deploy/start-railway.sh"]
