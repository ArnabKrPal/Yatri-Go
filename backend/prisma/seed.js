// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Database Seed Script (Phase 5)
//
//  Seeds:  City (Kolkata), Routes (7), Stops (all), Buses (11)
//  Source: backend/data/kolkata.js (DEMO DATA — labelled throughout)
//
//  Run: node prisma/seed.js
//  Or:  npx prisma db seed  (if configured in package.json → prisma.seed)
// ─────────────────────────────────────────────────────────────────────────────

const { PrismaClient } = require("@prisma/client");
const { ROUTES } = require("../data/kolkata");

const prisma = new PrismaClient();

async function main() {
  console.log("\n🌱 Seeding YatriGo database…\n");

  // ── 1. City ────────────────────────────────────────────────────────────
  // DEMO DATA — Kolkata is the only active city in Phase 5
  const kolkata = await prisma.city.upsert({
    where: { id: "kolkata" },
    update: {},
    create: { id: "kolkata", name: "Kolkata", state: "West Bengal", timezone: "Asia/Kolkata", active: true },
  });
  console.log(`  ✅ City: ${kolkata.name}`);

  // Also seed inactive placeholder cities (for multi-city UI demo)
  for (const city of [
    { id: "mumbai", name: "Mumbai",  state: "Maharashtra", timezone: "Asia/Kolkata", active: false },
    { id: "delhi",  name: "Delhi",   state: "Delhi",       timezone: "Asia/Kolkata", active: false },
  ]) {
    await prisma.city.upsert({ where: { id: city.id }, update: {}, create: city });
  }

  // ── 2. Routes, Stops, Buses ────────────────────────────────────────────
  let totalStops = 0;
  let totalBuses = 0;

  for (const route of ROUTES) {
    // Route
    await prisma.route.upsert({
      where: { id: route.id },
      update: { name: route.name, direction: route.direction, color: route.color },
      create: {
        id: route.id,
        cityId: route.city_id,
        routeNumber: route.route_number,
        name: route.name,
        direction: route.direction ?? "",
        color: route.color,
      },
    });

    // Stops
    for (const stop of route.stops) {
      await prisma.stop.upsert({
        where: { id: stop.id },
        update: { lat: stop.lat, lng: stop.lng, sequence: stop.sequence },
        create: {
          id: stop.id,
          stopKey: stop.stop_id,
          routeId: route.id,
          name: stop.name,
          lat: stop.lat,
          lng: stop.lng,
          sequence: stop.sequence,
        },
      });
      totalStops++;
    }

    // Buses
    for (const bus of route.buses) {
      await prisma.bus.upsert({
        where: { id: bus.id },
        update: { capacity: bus.capacity },
        create: {
          id: bus.id,
          registration: bus.reg,
          routeId: route.id,
          capacity: bus.capacity,
        },
      });
      totalBuses++;
    }

    console.log(
      `  ✅ Route ${route.route_number.padEnd(6)} → ${route.stops.length} stops, ${route.buses.length} buses`
    );
  }

  console.log(`\n📊 Seed summary:`);
  console.log(`   Cities:  3 (1 active)`);
  console.log(`   Routes:  ${ROUTES.length}`);
  console.log(`   Stops:   ${totalStops}`);
  console.log(`   Buses:   ${totalBuses}`);
  console.log(`\n✅ Database seeded successfully!\n`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
