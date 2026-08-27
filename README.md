# YatriGo

**Smart, Crowdsourced Public Transportation Intelligence**

YatriGo turns passenger smartphones into a distributed sensing network for real-time bus tracking, crowd estimation, ETA prediction, and intelligent route guidance — starting with a Kolkata-first MVP.

Built by **Team_TRINETRA** · Narula Institute of Technology · HyperFusion 2026 (Category: Travel & Tourism → Software)

---

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [Core Features](#core-features)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Getting Started](#getting-started)
- [Project Status: MVP vs. Vision](#project-status-mvp-vs-vision)
- [Roadmap](#roadmap)
- [Known Limitations](#known-limitations)
- [Social & Environmental Impact](#social--environmental-impact)
- [Team](#team)
- [License](#license)

---

## Overview

Public bus commuting in most Indian cities suffers from a lack of real-time visibility: passengers rely on static timetables, have no idea how full an incoming bus is, and juggle fragmented apps for routes, timing, and safety. YatriGo addresses this by treating every passenger's phone as a sensor — combining live GPS signals and crowdsourced occupancy reports into a single intelligence layer that predicts crowd levels, arrival times, and the best route to take.

The core idea is a network effect: **more users → more data → better predictions → more users.**

## Problem Statement

> Overcoming the lack of real-time bus information, YatriGo delivers intelligent live tracking, crowd monitoring, and AI-powered route guidance to make daily commuting safer, faster, and more reliable.

| Problem | Today | YatriGo's Approach |
|---|---|---|
| No real-time visibility | "Bus should arrive at 8:30" — no idea where it actually is | Live GPS + crowd signals → "Bus is 2.1 km away, ETA 7 min" |
| Crowd uncertainty | Passenger discovers overcrowding only at the stop | Live LOW / MEDIUM / HIGH crowd badge per bus |
| Fragmented networks | Separate apps/sources for route, timing, location, safety | One unified app for live tracking, routing, and safety |
| Poor connectivity | Map/route becomes unusable with no signal | Offline-first caching of routes, stops, and last-known data |
| Narrow existing apps | Competitors focus on booking or limited city coverage | Full journey intelligence: "One App, Better Commute, Smarter Everyday" |

## Core Features

| Feature | Description |
|---|---|
| **Live Bus Tracking** | Real-time GPS position, speed, heading, next stop, and ETA, pushed to clients without manual refresh. |
| **Crowd Intelligence** | Crowdsourced passenger reports estimate occupancy (LOW/MEDIUM/HIGH) without hardware on every bus. |
| **AI ETA Prediction** | ML model using GPS + historical travel time + traffic + time/day to predict arrival, replacing naive distance/speed math. |
| **AI Crowd Prediction** | Predicts how crowd levels will trend over the next few stops, not just the current state. |
| **AI Route Guidance** | Scores route options on time, crowd, transfers, walking distance, and reliability to recommend the best one. |
| **Smart Bus Stop Alerts** | Notifies passengers as their stop approaches ("2 stops remaining" → "Your stop is next"). |
| **Smart Safety Shield** | SOS button, trusted-contact alerts, and live trip sharing for safer solo travel. |
| **Offline Support (PWA)** | Service worker + cache keeps routes/stops accessible without connectivity. |
| **Multi-City Architecture** | City modeled as a first-class entity so new cities can be added without rebuilding the platform. |
| **Low Data Consumption** | Compact payloads, incremental updates, and push-based updates instead of constant polling. |

## System Architecture

YatriGo is organized into three conceptual layers:

1. **Observe** — Where are buses and passengers right now? (GPS signals, crowd reports)
2. **Understand** — How crowded is the bus? How long will the journey take? (AI/ML engine)
3. **Decide** — Which route should the passenger take? (Route ranking/recommendation)

**Component flow:**

```
Passenger App / PWA
      │
      ▼
  API Gateway
      │
      ▼
Route Service / Tracking Service / User Service
      │
      ▼
Data Layer (PostgreSQL + PostGIS, Redis cache)
      │
      ▼
AI/ML Engine (ETA Model, Crowd Model, Route Engine)
      │
      ▼
Real-Time Information
      │
      ▼
Live Tracking · Smart Alerts · Safety Shield → delivered to passenger
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend / App | React + Vite + Tailwind (PWA), with React Native + Expo as the native app track |
| Maps | OpenStreetMap + Leaflet (web) / `react-native-maps` (app); OSRM/GraphHopper for routing |
| Backend | Node.js + Express, REST API; Server-Sent Events (web) / Socket.IO (mobile) for live push |
| Database | PostgreSQL + PostGIS for persistent data |
| Cache | Redis for live bus positions |
| AI / ML | Python + FastAPI microservice; scikit-learn / XGBoost / LightGBM |
| Deployment | Frontend → Vercel; Backend → Render/Railway; DB → managed PostgreSQL |
| Native Build & Distribution | Expo Application Services (`eas build`) for a real installable Android `.apk`/`.aab` |

> **Platform direction:** MVP ships as a PWA/web app; a React Native (Expo) native app is the stretch goal, sharing the same backend and API contract.

## Database Schema

| Table | Key Fields |
|---|---|
| Users | `id, name, email, phone, push_token, created_at` |
| Cities | `id, name, state, timezone` |
| Routes | `id, city_id, route_number, name` |
| Stops | `id, route_id, name, latitude, longitude, sequence` |
| Buses | `id, registration_number, route_id, capacity, operator_id` |
| Bus Locations (live) | `bus_id, latitude, longitude, speed, heading, timestamp` |
| Crowd Reports | `id, user_id, bus_id, route_id, crowd_level, latitude, longitude, timestamp` |
| Trips | `id, user_id, source, destination, route_id, start_time, end_time` |
| Emergency Contacts | `id, user_id, contact_name, contact_phone` (Safety Shield) |
| Trip Shares | `id, trip_id, shared_with_contact_id, live_location_enabled` (Safety Shield) |

## API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Backend health check |
| GET | `/api/cities` | List supported cities |
| GET | `/api/routes` | Retrieve routes (optionally filtered by city) |
| GET | `/api/routes/:id` | Route detail and ordered stop list |
| GET | `/api/search` | Route search between source and destination |
| GET | `/api/live-estimates` | Live bus positions and ETA for a route |
| GET | `/api/events` | Server-Sent Events stream for live updates (web) |
| Socket.IO event | `live:update` | Server push of live bus/crowd updates (mobile) |
| POST | `/api/crowd-report` | Submit a passenger crowd/location signal |
| POST | `/api/stop-tracking` | Register a "notify before my stop" request |
| POST | `/api/register-push-token` | Store a device's push token against a user |
| POST | `/api/sos` | Trigger an emergency alert (Safety Shield) |
| POST | `/api/trip-share` | Start sharing a live trip with a trusted contact |
| POST | `/api/clear-reports` | Dev/demo utility to reset in-memory data |

**Example — `POST /api/crowd-report` payload:**

```json
{
  "userId": "passenger-123",
  "routeNumber": "S12",
  "direction": "Newtown Bus Stand to Howrah Station",
  "progress": 0.42,
  "lat": 22.57,
  "lng": 88.36,
  "speedKmph": 24
}
```

## Getting Started

> Fill in exact commands once the repository structure is finalized. Suggested monorepo layout: `/app` (frontend/PWA or Expo app) and `/backend` (Node + Express API).

```bash
# Clone the repository
git clone <repo-url>
cd yatrigo

# Install and run the backend
cd backend
npm install
cp .env.example .env
npm run dev        # starts the API on http://localhost:<port>

# Install and run the frontend (new terminal)
cd ../app
npm install
npm run dev         # web/PWA
# or, for the Expo app:
# npx expo start    # scan the QR code with Expo Go
```

Visit `http://localhost:<port>/api/health` to confirm the backend is running before loading the frontend.

## Project Status: MVP vs. Vision

Honest framing for reviewers: *YatriGo currently has a functional MVP, and the hackathon build extends this architecture toward a fully intelligent transit platform.*

| Component | Current Repository | Hackathon Target |
|---|---|---|
| Kolkata route search | ✅ Implemented | ✅ |
| Route details & ordered stops | ✅ Implemented | ✅ |
| Crowd reports | ✅ Implemented | ✅ |
| Live estimates | ✅ Implemented | ✅ |
| Live updates (SSE) | ✅ Implemented | ✅ |
| PWA / offline caching | ✅ Implemented | ✅ |
| Persistent database | ❌ In-memory only | 🔜 PostgreSQL + PostGIS |
| Verified GPS coordinates | ❌ Approximate | 🔜 Survey-verified stop geodata |
| AI ETA prediction | ❌ Not yet | 🔜 ML model |
| AI crowd prediction | ❌ Not yet | 🔜 ML model |
| AI route optimization | ❌ Not yet | 🔜 Weighted scoring engine |
| Smart Safety Shield | 🔧 Proposed | 🔜 SOS + trip sharing |
| Multi-city support | 🔧 Proposed | 🔜 City as first-class entity |

The backend currently stores live reports in memory (resets on restart), and stop coordinates are not yet survey-verified — both are documented, known limitations rather than hidden gaps.

## Roadmap

Build phases (see `YatriGo_App_Build_Prompt.md` for the full native-app build plan):

1. **Project Scaffold** — backend health check + frontend connectivity screen
2. **Route Search & Route Detail** — seeded Kolkata routes, search endpoint
3. **Live Bus Tracking** — simulated GPS, Socket.IO/SSE, live map
4. **Crowd Reporting** — crowdsourced signal submission and aggregation
5. **Persistence Upgrade** — PostgreSQL + PostGIS, Redis for live positions
6. **AI Layer** — FastAPI ETA/crowd prediction microservice
7. **Smart Stop Alerts + Offline Cache** — push notifications, offline-first caching
8. **Smart Safety Shield** — SOS, trusted contacts, live trip sharing
9. **AI Route Guidance** — weighted route ranking and recommendation
10. **Polish & Demo Build** — onboarding, demo panel, signed installable build

**Beyond the hackathon:**
- Kolkata → West Bengal → Major Indian Cities → Multi-City Platform → India-wide Mobility Intelligence
- AR navigation to the bus stop
- Gamification and rewards for crowd reporters
- Multimodal trip planning (walk + bus + metro + auto)
- Smart ticketing (search → route → ticket → payment → QR → travel)

## Known Limitations

- **In-memory storage:** live reports and positions reset on backend restart until the PostgreSQL/Redis migration lands.
- **Approximate stop coordinates:** not yet survey-verified.
- **Simulated GPS/SOS in demos:** bus movement and emergency alerts are simulated for demo purposes where real hardware/paid services (e.g., SMS delivery) are unavailable.
- **Cold start:** the crowdsourcing model needs an initial base of active users to be useful; mitigated via gamification and community/campus launch strategies.

## Social & Environmental Impact

- **Zero Wait Commute** — reduce unnecessary waiting through accurate live ETAs.
- **Secure Every Journey** — improve passenger safety, especially for women and solo travellers.
- **Eco-Friendly Transit** — build confidence in public transport, with the potential to reduce reliance on private vehicles.
- **Anywhere, Anytime** — provide transportation information whenever it's needed, online or offline.

*The link between better transit information and lower private-vehicle dependency is a long-term impact goal, not a measured outcome of the current MVP.*

## Team

**Team_TRINETRA** · Narula Institute of Technology · HyperFusion 2026

## License

_Add a license (e.g., MIT) before publishing this repository publicly._

---

*"YatriGo is an AI-powered public transportation intelligence platform. Instead of only showing bus routes or schedules, it combines real-time bus tracking, crowdsourced passenger information, crowd estimation, and intelligent route guidance. We are starting with a Kolkata-first MVP and designing the architecture to scale across cities."*
