import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the project root so a stray lockfile higher up the disk can't confuse the build.
  outputFileTracingRoot: path.resolve(__dirname),
  devIndicators: false,
  // Već učitane strane ostaju u pregledaču pola minuta, pa je povratak na njih trenutan. Svaka izmena podataka ih osvežava.
  experimental: { staleTimes: { dynamic: 30, static: 180 } },
  // Probna baza mora da putuje uz svaku serversku funkciju (vidi lib/db.ts).
  outputFileTracingIncludes: { "/*": ["./prisma/dev.db"], "/**/*": ["./prisma/dev.db"] },
  webpack: (config, { dev }) => {
    // The SQLite file changes on every write. Without this the dev server treats each write as a
    // source change, recompiles, and the hot-reload refresh swallows whatever the user does next.
    if (dev) config.watchOptions = { ...config.watchOptions, ignored: ["**/node_modules/**", "**/.git/**", "**/.next/**", "**/prisma/*.db", "**/prisma/*.db-*"] };
    return config;
  },
};

export default nextConfig;
