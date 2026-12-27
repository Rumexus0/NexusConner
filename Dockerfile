# Stage 1: Build Rust native addon (nexus-core)
FROM rust:1.83-slim-bookworm AS rust-builder
WORKDIR /build
COPY native/nexus-core ./native/nexus-core
RUN cd native/nexus-core && CARGO_BUILD_JOBS=1 cargo build --release \
  && mkdir -p /out \
  && cp target/release/libnexus_core.so /out/nexus-core.node

# Stage 2: Runtime image (Node.js + FFmpeg + yt-dlp + NexusConner + NexusMusic + API)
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

# 1) Ana bot (NexusConner) bağımlılıkları (tsc build için devDependencies dahil)
COPY package*.json ./
RUN NODE_OPTIONS="--max-old-space-size=1024" npm install --no-audit --no-fund --maxsockets=2 && npm cache clean --force

# 2) Müzik botu (NexusMusic) bağımlılıkları (tsc build için devDependencies dahil)
COPY NexusMusic/package*.json ./NexusMusic/
RUN cd NexusMusic && NODE_OPTIONS="--max-old-space-size=1024" npm install --no-audit --no-fund --maxsockets=2 && npm cache clean --force

# 3) Dashboard API sunucusu bağımlılıkları
COPY dashboard/package*.json ./dashboard/
RUN cd dashboard && NODE_OPTIONS="--max-old-space-size=1024" npm install --no-audit --no-fund --maxsockets=2 && npm cache clean --force

# Proje dosyalarını kopyala
COPY . .

# Rust native addon (.node) kopyala (Stage 1'den)
COPY --from=rust-builder /out/nexus-core.node /app/native/nexus-core/nexus-core.node

# Ana bot (NexusConner) ve Müzik botu (NexusMusic) TypeScript production build
RUN npm run build && cd NexusMusic && npm run build

# Next.js production build (Railway üzerinde API + uploads backend olarak çalışır)
RUN cd dashboard && npm run build

# Başlatıcı script yetkisi
RUN chmod +x /app/deploy/start-railway.sh

ENV NODE_ENV=production
EXPOSE 3000

CMD ["/app/deploy/start-railway.sh"]
