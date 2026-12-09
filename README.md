# MedPulse — AI-Powered Healthcare, Health Passport & Emergency SOS Platform

Full-stack healthcare application built with **React + TypeScript + Tailwind CSS**, **Supabase (Auth, PostgreSQL, Row Level Security, Realtime, Edge Functions)**, and **Razorpay** server-verified payments.

## Architecture Overview

- **Frontend (`src/`)**:
  - **Landing Page (`/`)**: Practo-inspired specialist directory with live 🟢 Online / 🔴 Offline doctor availability updates via Supabase Realtime, specialization search, Voice AI overview, and Emergency SOS highlights.
  - **Authentication (`/auth`)**: Role-based sign-in and registration. Patient registration initializes a digital **Health Passport** immediately; Doctor registration submits medical license/qualifications for Admin verification.
  - **Patient Dashboard (`/patient`)**: Search & filter verified doctors, book appointments with Razorpay checkout, manage digital Health Passport, record **AI Voice-to-Text consultation requests**, view appointment/payment history, trigger **Emergency SOS** with live GPS + nearby hospitals, and chat with doctors/admins.
  - **Doctor Dashboard (`/doctor`)**: Verification gate until Admin approval, live 🟢/🔴 duty status toggle (auto-online on login, auto-offline on logout), real-time Voice AI consultation inbox with **atomic PostgreSQL row-lock acceptance** (automatically closes the request for all other doctors and notifies them), Emergency SOS feed, appointment & prescription management, **Health Passport access unlocked only after accepting**, and net earnings ledger.
  - **Admin Dashboard (`/admin`)**: Real-time platform metrics, doctor credential verification queue, live doctor availability monitor, patient & Health Passport oversight, appointment & SOS monitoring, **configurable platform commission rate**, Razorpay transaction ledger, and direct messaging to doctors & patients.

- **Database & Security (`supabase/migrations/001_initial_schema.sql`)**:
  - Complete PostgreSQL schema with `SECURITY DEFINER` role helpers, RLS policies across every table, financial/verification guard triggers, atomic `accept_consultation_request` and `accept_emergency_request` RPCs, and Supabase Realtime publication.

- **Secure Backend (`supabase/functions/` & `server/index.ts`)**:
  - `razorpay-create-order`: Validates JWT, reads authoritative doctor fee & commission rate from Postgres, creates appointment & Razorpay Order.
  - `razorpay-verify-payment`: Constant-time HMAC-SHA256 verification (`RAZORPAY_KEY_SECRET`), marks payment & appointment paid, issues receipt, notifies patient & doctor.
  - `ai-triage`: Uses `GEMINI_API_KEY` when configured, with deterministic clinical NLP fallback in `shared/clinicalTriage.ts`.

## Setup Instructions

1. **Create a Supabase Project** and run `supabase/migrations/001_initial_schema.sql` in the **SQL Editor**.
2. **Create Environment File**:
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_RAZORPAY_KEY_ID`, and backend secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`).
3. **Create an Admin Account**:
   - Register normally through `/auth?mode=register` (or create a user in Supabase Auth), then run `supabase/seed_admin.sql` (updating the email) in the Supabase SQL Editor to grant `admin` role.
4. **Deploy Edge Functions OR Run Local Verification API**:
   - **Option A — Supabase Edge Functions (Recommended for production)**:
     Set `VITE_BACKEND_MODE=edge` in `.env`, deploy `supabase/functions/*` via `npx supabase functions deploy`, and set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `GEMINI_API_KEY` in Supabase Edge Function Secrets.
   - **Option B — Local Node Verification Server (No Docker/Deno needed)**:
     Set `VITE_BACKEND_MODE=local` in `.env` and run:
     ```bash
     npm install
     npm run dev:full
     ```

## Scripts

- `npm run dev` — Start Vite frontend (`http://localhost:5173`)
- `npm run dev:full` — Start Vite frontend + local Node verification backend (`http://localhost:8787`)
- `npm run build` — TypeScript check + production Vite bundle
- `npm test` — Run Vitest unit & UI smoke tests
