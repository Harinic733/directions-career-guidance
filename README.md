# Directions

**A calm, trustworthy career guidance web app for Indian students across every academic stream — Class 11–12, Diploma, Undergraduate, and Postgraduate.**

Directions helps students navigate options across **Engineering, Pure Sciences, Medical & Allied Health, Commerce, Management, Arts & Humanities, Law, Design & Architecture, Mass Communication, Hospitality, Agriculture, and Education** — with curated Indian exam pathways, realistic LPA ranges, free resources (NPTEL, SWAYAM, Unacademy free, official portals), and a structured preparation tracker.

> **Demo Video:** [Watch Demo Video on Google Drive]([https://drive.google.com/file/d/YOUR_DEMO_VIDEO_ID_HERE/view](https://drive.google.com/file/d/1UJB8PpGEDsIkCZvR9qGUXXdGGZeqEAba/view?usp=sharing)) 

---

## Core Features

1. **Guided Profile (`Stream -> Course -> Year`)**
   - Calm, one-question-per-screen onboarding covering stream, course, year/semester, interest cards, strengths, goal type (`Stable job` / `High salary` / `Government service` / `Business` / `Higher studies` / `Not sure`), and city tier / relocation willingness.
   - **"I am not sure yet" Discovery:** Gemini suggests 3 matching courses and career paths grounded in our Indian course catalog, complete with a *"Why am I seeing this?"* explanation.
   - **"Try a sample student"** selector with 3 pre-built Indian student profiles (**B.Com**, **BA**, and **B.Tech**).

2. **Interactive Career Map + Compare**
   - **React Flow** branch map with the selected course as the root node and color-coded career paths (Private job, Government exam, Higher studies, Professional certification, Entrepreneurship / Creative).
   - Click any node to open a detailed side panel showing Gemini's **Fit %**, one-line *"why this suits you"*, required skills, key exams, LPA range, 3–5 stage timeline, and free Indian resources (names + copyable search keywords, zero invented URLs).
   - **Filters:** Filter paths by type (Government vs Private vs Higher Studies), salary range, and preparation time.
   - **Compare Mode:** Pick 2–3 paths to inspect preparation effort, cost, salary, risk level, and time to first job side by side.

3. **Personalized Roadmap + Progress Tracker**
   - Uses **Gemini Google Search grounding** to reflect up-to-date Indian exam windows and eligibility, surfacing cited web sources and a *"Why am I seeing this?"* card.
   - **Skill-Gap View:** Clean horizontal bars (`Current` vs `Needed`) with the top 3 priority gaps highlighted.
   - **Yearly -> Monthly -> Weekly Plan** and **Milestone Timeline**.
   - **Drag-and-Drop Board (`@dnd-kit`)** across **To do / Doing / Done** columns (with accessible keyboard move buttons) that updates the **Preparation Readiness %** progress bar live.

4. **Calm Editorial UX & Bilingual Toggle**
   - Warm paper canvas (`#FAF8F5`), Fraunces serif headings + Inter body text, single deep-teal accent (`#0F5E59`), and an **English / हिंदी** toggle for main UI labels.
   - Zero login required (`localStorage` persistence) and profile-aware fallback JSONs for every API route.

---

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript)
- **Styling & UI:** Tailwind CSS, shadcn/ui-style Radix primitives, Fraunces & Inter (`next/font/google`), Lucide line icons, Framer Motion
- **Interactive Diagrams & Drag-and-Drop:** React Flow (`@xyflow/react`), dnd-kit (`@dnd-kit/core`)
- **AI & Grounding:** Google Gemini API (`@google/genai` with `gemini-3.8-flash`), Gemini Google Search grounding, Zod schema validation
- **Curated Data (Lightweight RAG):** `/data/courses.json` injected via `/lib/rag.ts`
- **Persistence:** Browser `localStorage`
- **Hosting:** Vercel-ready

---

## Local Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env.local` and add your free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey):

```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
```

> **Note:** Even if `GEMINI_API_KEY` is omitted, Directions falls back cleanly to profile-aware JSON responses for every endpoint. Note that Gemini Google Search grounding requires a billing-enabled tier on newer Gemini models; on Free-tier keys, Directions automatically retries with live Gemini without Search grounding before falling back.

### 3. Run the development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Deploy to Vercel
1. Push this repository to GitHub.
2. Import the project in **Vercel**.
3. Add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL=gemini-3.8-flash`) in Vercel **Environment Variables**.
4. Deploy.

---

## AI & Third-Party Transparency

Directions uses the following AI services, libraries, and platforms:

- **Google Gemini API (`@google/genai`)**: Generates course discovery suggestions, career-map Fit % annotations, and personalized roadmaps strictly inside server-side Next.js API routes.
- **Google Search Grounding**: Enabled in `/api/career-map` and `/api/roadmap` (`tools: [{ googleSearch: {} }]`) to anchor Indian exam dates, eligibility, and salary trends, displaying clickable source links when available.
- **React Flow (`@xyflow/react`)**: Powers the interactive node-and-edge career branch map.
- **dnd-kit (`@dnd-kit/core`)**: Powers the drag-and-drop To do / Doing / Done preparation tracker board.
- **shadcn/ui**: Component architecture built with Radix UI (`@radix-ui/react-slot`, `@radix-ui/react-progress`, `@radix-ui/react-dialog`) and `class-variance-authority`.
- **Tailwind CSS**: Utility-first styling for the calm `#FAF8F5` paper and deep-teal editorial design system.
- **Framer Motion**: Subtle page and step transitions.
- **Vercel**: Target hosting platform for Next.js App Router and serverless API routes.
- **Antigravity**: AI coding assistant used to design, implement, and verify the application.
