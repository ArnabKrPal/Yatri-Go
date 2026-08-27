# YatriGo 🚌

> Crowdsourced, AI-powered public-transport intelligence for Kolkata (and beyond).  
> Built with **React Native + Expo** (mobile app) and **Node.js + Express + Socket.IO** (backend).  
> Team TRINETRA — Narula Institute of Technology — HyperFusion 2026

---

## Project Structure

```
YatriGo/
├── app/          # Expo React Native mobile app
├── backend/      # Node.js + Express + Socket.IO API server
└── README.md
```

---

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | ≥ 18 | https://nodejs.org |
| npm | ≥ 9 | bundled with Node |
| Expo Go | latest | iOS App Store / Google Play Store |

---

## 🖥️ Running the Backend

```bash
# 1. Enter the backend directory
cd backend

# 2. Install dependencies
npm install

# 3. Copy and configure environment variables
cp .env.example .env
# (Edit .env if needed — defaults work out-of-the-box for Phase 1)

# 4. Start the dev server
npm run dev
```

You should see:
```
🚌 YatriGo Backend running on port 3000
   Health check: http://localhost:3000/api/health
```

---

## 📱 Running the App on Your Phone (Expo Go — QR Code Flow)

> **Important:** Your phone and laptop must be on the **same WiFi network**.

```bash
# 1. Enter the app directory
cd app

# 2. Install dependencies
npm install

# 3. Copy and configure environment variables
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to your laptop's LAN IP (not localhost!)
# Example: EXPO_PUBLIC_API_URL=http://192.168.1.42:3000

# 4. Start the Expo development server
npx expo start
```

A **QR code** will appear in the terminal.

- **Android:** Open the **Expo Go** app → tap "Scan QR code" → scan the code in the terminal.
- **iOS:** Open the default **Camera app** → point at the QR code → tap the Expo Go banner.

The app will load on your phone and show **"Backend connected ✅"** if the backend is running, or **"Backend offline ❌"** if it isn't.

### Finding Your LAN IP

```bash
# macOS / Linux
ipconfig getifaddr en0       # or: ifconfig | grep "inet "

# Windows
ipconfig                     # look for "IPv4 Address" under your WiFi adapter
```

---

## 🧪 Verifying the Backend is Up

```bash
curl http://localhost:3000/api/health
# → { "status": "ok", "service": "YatriGo Backend", ... }
```

---

## Build Phases

| Phase | Status | What's built |
|-------|--------|-------------|
| 1 | ✅ Done | Scaffold, health check, Expo Go connectivity |
| 2 | ⏳ Next | Route search + Kolkata seed data |
| 3 | ⬜ | Live bus tracking (simulated GPS + map) |
| 4 | ⬜ | Crowd reporting |
| 5 | ⬜ | PostgreSQL + Redis persistence |
| 6 | ⬜ | AI ETA & crowd prediction |
| 7 | ⬜ | Push notifications + offline cache |
| 8 | ⬜ | Safety Shield (SOS + trip share) |
| 9 | ⬜ | AI route ranking |
| 10 | ⬜ | Polish + EAS Android APK build |

---

## Team

**Team TRINETRA** — Narula Institute of Technology  
HyperFusion 2026 — Travel & Tourism (Software)
