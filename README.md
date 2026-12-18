# Student & Staff Profile Platform

A Next.js + Supabase portfolio and profile directory application with:
- **Public Student Directory** (`/`)
- **Unlisted Staff Pages** (`/p/<slug>`, managed via `/dashboard/staff` for admins)
- **Auto-Generated Blue & Orange Resume** (`/p/<slug>/resume`) with Print / Save-as-PDF
- **Gemini-Powered ATS Score Checker** (`/p/<slug>/resume#ats`, unlocked with activation code `activate`)

---

## 1. Prerequisites

- **Node.js** (v20+ recommended) and **npm**
- A **Supabase** project (for database, storage, and authentication)
- *(Optional)* A **Gemini API Key** from Google AI Studio for AI-powered ATS resume scoring

---

## 2. Install Dependencies

```bash
npm install
```

---

## 3. Configure Environment Variables

Copy `.env.example` to `.env` in the project root and fill in your credentials:

```env
# Supabase (Project Settings -> API)
NEXT_PUBLIC_SUPABASE_URL="https://your_project_id.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your_anon_publishable_key_here"
SUPABASE_SERVICE_ROLE_KEY="your_service_role_key_here"

# Optional Gemini API Key (Server-side only — for ATS resume scoring)
GEMINI_API_KEY="your_gemini_api_key_here"
```

> If `GEMINI_API_KEY` is not provided, the ATS Score Checker automatically falls back to local keyword matching.

---

## 4. Supabase Database & Auth Setup

If you haven't set up your Supabase tables and admin role yet, follow the SQL and Auth steps in [context files/manual work.md](context%20files/manual%20work.md) to:
1. Create `student_profiles`, `user_roles`, and RLS policies.
2. Configure **Authentication → URL Configuration** (`http://localhost:3000` and `http://localhost:3000/api/auth/callback`).
3. Grant your user the `admin` role in `public.user_roles`.

---

## 5. Run the Project

### Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build & Start
```bash
npm run build
npm run start
```

### Other Useful Scripts
```bash
npm run lint   # Run ESLint
npm test       # Run Vitest tests
```

---

## 6. Key Routes

| Route | Description |
| :--- | :--- |
| `/` | Public directory (lists **Student** profiles only; Staff profiles are hidden) |
| `/auth` | Admin sign in / sign up |
| `/dashboard` | Profile editor (redirects to latest profile or `/dashboard/new`) |
| `/dashboard/new?type=student` | Create a new Student profile |
| `/dashboard/new?type=staff` | Create a new unlisted Staff profile |
| `/dashboard/staff` | Admin-only list of unlisted Staff profiles |
| `/p/<slug>` | Public profile page (works for both Student and Staff profiles) |
| `/p/<slug>/resume` | Auto-generated Blue & Orange resume + Print-to-PDF + ATS Score Checker |
