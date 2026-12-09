# FindIt AI – Smart Lost & Found Detective

**FindIt AI** is a full-stack, AI-powered Lost & Found platform built with React, TypeScript, Tailwind CSS, Framer Motion, Node.js, Express, SQLite (`node:sqlite`), Leaflet/OpenStreetMap, and a collaborative 7-Agent AI matching architecture.

---

## Key Features

- **Modern SaaS UI & Light/Dark Mode**: Default Light Mode with working Dark Mode toggle, glassmorphism cards, Framer Motion animations, skeleton loaders, and Lucide icons.
- **User & Admin Authentication**: Secure bcrypt password hashing, JWT authentication, registration, login, forgot/reset password flow, and protected User & Admin dashboards.
- **Lost & Found Reporting with Real Photo Upload**: Upload item photographs (Multer storage), select from 10 item categories, and pin approximate locations on an interactive OpenStreetMap Leaflet map.
- **Privacy-Preserving Found Reports**: Private identifying characteristics of found items are stored separately in SQLite and stripped from all public API responses.
- **7-Agent Collaborative AI Engine**:
  1. **Image Recognition Agent**: Compares photographs using multimodal Gemini Vision (when `GEMINI_API_KEY` is provided) or a real local Computer Vision fallback (64-bit perceptual dHash + center-weighted RGB color histogram + dominant palette).
  2. **Description Analysis Agent**: Semantic NLP comparison using Gemini or TF-IDF cosine + synonym graph fallback.
  3. **Location Intelligence Agent**: Exact Haversine geographical distance scoring (km).
  4. **Date Analysis Agent**: Temporal causality & timeline proximity scoring.
  5. **Matching Agent**: Synthesizes scores with configurable weights (default: **40% Image, 30% Description, 20% Location, 10% Date**) into `Excellent Match`, `Possible Match`, and `Low Match` tiers.
  6. **Ownership Verification Agent**: Generates 3 non-leaking questions from private finder notes and scores claimant responses as an advisory signal—never auto-approving ownership.
  7. **Notification Agent**: Dispatches persistent in-app alerts for matches, verification claims, approvals, rejections, and recoveries.
- **Transparent AI vs. Fallback Labeling**: Every match card and agent trace explicitly labels whether it ran on a **Live AI Model** or the **Fallback CV/NLP Engine**.
- **Interactive Maps & Floating AI Chatbot**: Explore items on Leaflet maps with radius filtering, and ask the bottom-right AI Chatbot to search live items, check report status, or explain recovery steps.
- **Admin Console**: Platform analytics charts, live configurable matching weights, report flagging/deletion, user suspension, and verification/dispute resolution.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide React, Leaflet
- **Backend**: Node.js 24, Express.js, `node:sqlite`, Multer, bcryptjs, jsonwebtoken, Jimp
- **Optional External AI**: Google Gemini API (`GEMINI_API_KEY`)

---

## Setup & Local Startup

### 1. Prerequisites
- **Node.js v22+** (tested on Node v24.14.0 with native `node:sqlite`)
- **npm**

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` (a default `.env` is already included for instant local startup):
```env
PORT=4000
JWT_SECRET=findit-ai-hackathon-super-secret-jwt-key-change-in-production
NODE_ENV=development
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
DATABASE_PATH=./server/data/findit.db
```
> Leave `GEMINI_API_KEY` blank to run completely locally with the transparent Fallback CV/NLP Engine, or add a Gemini API key to activate multimodal Gemini Vision + NLP matching.

### 4. Start the Application (Frontend + Backend)
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:4000`
- The SQLite database (`server/data/findit.db`) is automatically initialized and seeded with clearly labeled **Demo Records** (black leather wallets, blue canvas backpacks, titanium smartphones, silver wristwatches, plus a recovered sample) on first startup.

### 5. Production Build
```bash
npm run build
npm start
```

---

## Hackathon Demo Accounts

Use the 1-click sign-in cards on the `/auth` page or enter manually:
- **Lost Item Reporter (User)**: `alex@findit.ai` / `DemoUser123!`
- **Found Item Reporter (Finder)**: `maya@findit.ai` / `DemoUser123!`
- **Platform Admin**: `admin@findit.ai` / `AdminFindIt123!`
