# 📦 Digital Suggestion Box (Campus Feedback Portal)

A multi-tenant ("multi-college") campus feedback and grievance management portal built with **React 19**, **TypeScript**, **Vite**, **Supabase (PostgreSQL)**, and **Firebase Authentication**.

---

## ✨ Features

- **Public Suggestion Box**: Students can submit category-tagged suggestions (Academic, Infrastructure, Canteen, Transport) with optional anonymity and upvoting.
- **Confidential Private Complaints**: Encrypted/restricted triage for urgent issues (e.g. Ragging, Abuse) viewable strictly by authorized college administrators and department personnel.
- **Smart AI-Assisted Clustering**: Automatic grouping of similar complaints and suggestions using NLP tokenization, stemming, and hybrid text similarity algorithms to facilitate bulk reviews and responses.
- **Polite Tone Sanitizer Agent**: Context-aware sanitization of abusive language without distorting domain infrastructure feedback or threat allegations.
- **Realtime Live Updates**: Supabase Realtime synchronization across all dashboards.
- **Role-Based Access Control**: Student, Department Staff, and Administrator views secured with server-side access code validation and Row Level Security (RLS).

---

## 🛠️ Tech Stack

- **Frontend**: React 19.2, TypeScript 5.9, Vite 7, Tailwind CSS 4
- **Auth**: Firebase Auth (Email/Password & Google Sign-In) + Supabase JWT session sync
- **Database & Realtime**: Supabase (PostgreSQL with Row Level Security & RPC functions)
- **Testing**: Vitest

---

## 🚀 Quick Setup & Installation

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory (based on `.env.example`):
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. Database Schema & RLS Setup
Run the SQL script [`supabase_setup.sql`](./supabase_setup.sql) in your **Supabase Project -> SQL Editor**. This sets up:
- `colleges`, `users`, `suggestions`, `private_complaints`, and `role_access_codes` tables.
- Row Level Security (RLS) policies.
- Server-side RPC functions (`verify_college_code`, `verify_role_access_code`, `upvote_suggestion`).
- Realtime publication subscriptions.

### 4. Run Development Server
```bash
npm run dev
```

### 5. Run Automated Tests
```bash
npm test
```

### 6. Build Production Bundle
```bash
npm run build
```

---

## 🔐 Security Architecture

- **Role Verification**: Admin and Department credentials require server-validated role access codes via `verify_role_access_code` RPC.
- **Row Level Security (RLS)**: Confidential complaints are protected against unauthorized anonymous key access.
- **Atomic Operations**: Suggestions upvotes execute atomically in PostgreSQL to prevent race conditions.
