// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Prisma Client Singleton  (Phase 5, Prisma 7+)
//
//  Uses the pg adapter pattern required by Prisma 7.
//  Graceful fallback: if DATABASE_URL is not set or DB unreachable,
//  isConnected = false and all callers fall back to in-memory data.
// ─────────────────────────────────────────────────────────────────────────────

let prisma = null;
let isConnected = false;

async function connectDB() {
  if (!process.env.DATABASE_URL) {
    console.log("[DB] DATABASE_URL not set — using in-memory fallback");
    return false;
  }
  try {
    const { PrismaClient } = require("@prisma/client");
    const adapterPkg = require("@prisma/adapter-pg");
    const { Pool } = require("pg");

    // @prisma/adapter-pg v7 exports PrismaPg (not PrismaPostgres)
    const PrismaPg = adapterPkg.PrismaPg ?? adapterPkg.PrismaPostgres ?? adapterPkg.default;
    if (!PrismaPg) throw new Error("No Prisma pg adapter found in package exports");

    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const adapter = new PrismaPg(pool);

    prisma = new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });

    // Test connection
    await prisma.$executeRaw`SELECT 1`;
    isConnected = true;
    console.log("[DB] ✅ PostgreSQL connected via pg adapter");
    return true;
  } catch (err) {
    console.warn(`[DB] ⚠️  Connection failed (${err.message}) — using in-memory fallback`);
    prisma = null;
    isConnected = false;
    return false;
  }
}

function getClient() {
  return prisma;
}

function dbConnected() {
  return isConnected;
}

async function disconnectDB() {
  if (prisma) {
    await prisma.$disconnect();
    isConnected = false;
  }
}

module.exports = { connectDB, getClient, dbConnected, disconnectDB };
