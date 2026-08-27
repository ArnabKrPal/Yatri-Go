// ─────────────────────────────────────────────────────────────────────────────
//  Prisma Configuration (Prisma 7+)
//  Connection URL is loaded from DATABASE_URL environment variable.
// ─────────────────────────────────────────────────────────────────────────────

import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "./prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL,
  },
  migrations: {
    seed: "node prisma/seed.js",
  },
});

