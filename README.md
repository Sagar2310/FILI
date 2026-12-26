# FILI — AI-Powered Fitness, Nutrition & Lifestyle Platform

Module 1 establishes a clean, maintainable foundation before building authentication, tracking workflows, analytics charts, or AI coaching endpoints.

## Technology Stack

- **Runtime (AI Studio preview)**: React 19 + Vite + TypeScript (App Router-style directory layout in `app/`)
- **Target production stack**: Next.js App Router, React, TypeScript, Tailwind CSS v4, shadcn/ui, Supabase, PostgreSQL, Gemini API (server-side only), Recharts (queued for Analytics module)
- **Icons**: `lucide-react`
- **Styling**: Tailwind CSS v4 with semantic CSS variables and light/dark mode support

> **Runtime Note**: This workspace runs inside the AI Studio live preview environment powered by Vite on port `3000`. All requested directories (`app/`, `components/`, `components/ui/`, `features/`, `lib/`, `hooks/`, `types/`, `services/`, `public/`, `supabase/`) are set up at the project root using the `@/*` path alias so you can migrate or deploy cleanly without reorganizing your modules.

## Folder Structure

```text
.
├── app/                   # App shell layout and page views
│   ├── layout.tsx         # Shared header, main container, and footer
│   └── page.tsx           # Module 1 foundation overview & directory explorer
├── components/            # Shared cross-feature components
│   ├── layout/            # Header and footer components
│   └── ui/                # shadcn/ui accessible primitives (button, card, input, separator)
├── features/              # Domain-sliced feature modules
│   ├── ai-coach/          # Future server-side Gemini coaching module
│   ├── fitness/           # Future workout & training module
│   ├── foundation/        # Module 1 explorer metadata
│   ├── lifestyle/         # Future sleep & habit module
│   └── nutrition/         # Future meal & macro module
├── hooks/                 # Reusable React hooks (useTheme, useMediaQuery)
├── lib/                   # Core utilities & Supabase client setup
│   ├── env.ts             # Public env validator (never exposes private keys)
│   ├── utils.ts           # cn() helper combining clsx + tailwind-merge
│   └── supabase/
│       └── client.ts      # Lazy, typed Supabase browser client singleton
├── public/                # Static assets served at /
├── services/              # External service boundaries (no fake/mock fallbacks)
├── src/                   # Vite runtime entry files (main.tsx, App.tsx, index.css)
├── supabase/              # Supabase CLI config & SQL migrations
│   ├── config.toml
│   ├── README.md
│   └── migrations/
│       └── 0001_initial_schema.sql
├── types/                 # Shared TypeScript domain & database definitions
├── components.json        # shadcn/ui configuration
├── .env.example           # Documented environment variable template
└── .gitignore             # Git & GitHub ignore rules
```

## Getting Started

1. **Install dependencies**

```bash
npm install
```

2. **Configure environment variables**

```bash
cp .env.example .env.local
```

Populate the public Supabase keys from **Supabase Dashboard → Settings → API**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Keep private secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) strictly server-side and never commit `.env.local`.

3. **Run the development server**

```bash
npm run dev
```

4. **Type-check and build**

```bash
npm run lint
npm run build
```

## Supabase Setup

See [`supabase/README.md`](./supabase/README.md) for linking your project and pushing the starter migration (`supabase/migrations/0001_initial_schema.sql`).

## Git & GitHub Workflow

`.gitignore` excludes `node_modules/`, build outputs (`dist/`, `.next/`), local Supabase temporary files, and all `.env*` files except `.env.example`.

```bash
git init
git add .
git commit -m "chore: initialize FILI Module 1 foundation"
```
