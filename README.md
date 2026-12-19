# Student & Staff Profile Platform

Built with **Next.js 16**, **Supabase**, **Tailwind CSS**, and **Framer Motion**, this platform turns raw student and staff achievements into sleek, high-impact digital portfolios and ATS-ready resumes. Every profile is backed by a clean, real-time editor where admins can drag-and-drop projects, attach multi-image galleries and demo videos, import structured JSON from external AI tools, and publish shareable `/p/<slug>` pages with zero friction.

What makes it stand out is its built-in **AI Career & Resume Engine**, powered by **Gemini 3.5 Flash** and **Groq** with automatic multi-key, multi-model load balancing and a live **Break** switch. Visitors and admins can generate a crisp, multi-page A4 **Blue & Orange Resume**, audit it against any job description for an instant **ATS Score**, revamp the resume in-place for that exact role, or fine-tune every section in an independent side-by-side customizer that remembers changes locally.

- **Public Student Directory (`/`) & Staff Directory (`/staff`):** Separate, clean directories with role-aware admin controls.
- **Rich Project & Experience Deep-Dives:** Interactive **Project Details** and **Experience Details** dialogs with Markdown rendering and a pinned media slider (YouTube, Loom, MP4, and multi-image galleries).
- **Auto-Generated Printable A4 Resume (`/p/<slug>/resume`):** Multi-page A4 pagination, **Uploaded PDF vs. Generated Resume** toggle, and a **Customize Resume** side panel saved in `localStorage`.
- **ATS Score Audit, Revamp & Dashboard AI Assist:** Load-balanced **Gemini 3.5 Flash + Groq** routing, **CREATE-framework** JSON import, and word-limited **Gemini Assist** buttons across every dashboard section.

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
