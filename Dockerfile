# Dependensi dipasang di stage tersendiri yang hanya bergantung pada
# package.json + bun.lock. Selama keduanya tidak berubah, stage ini
# diambil dari cache build (workflow sudah memakai cache gha mode=max),
# sehingga layer node_modules di image akhir identik dan tidak perlu
# di-pull ulang di Arcane saat yang berubah hanya kode.

FROM oven/bun:1.3.14 AS frontend-deps
WORKDIR /app/frontend
COPY frontend/package.json frontend/bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1.3.14 AS backend-deps
WORKDIR /app/backend
COPY backend/package.json backend/bun.lock ./
RUN bun install --frozen-lockfile

FROM oven/bun:1.3.14 AS frontend-build
WORKDIR /app/frontend
COPY --from=frontend-deps /app/frontend/node_modules ./node_modules
COPY frontend/ ./
RUN bun run build

# ─── Runtime ───
FROM oven/bun:1.3.14
WORKDIR /app

# Kode backend dan node_modules-nya sebagai layer terpisah:
# perubahan kode backend hanya menarik layer kode yang kecil.
COPY backend/ ./backend/
COPY --from=backend-deps /app/backend/node_modules ./backend/node_modules

# Hasil build frontend (kecil, ~2,8 MB)
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

# seed.json (opsional, untuk perintah seed)
COPY seed.json ./seed.json

WORKDIR /app/backend
EXPOSE 3000

ENV NODE_ENV=production

CMD ["bun", "src/index.ts"]
