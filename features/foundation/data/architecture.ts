import type { DirectoryEntry, RoadmapModule } from "@/types";

export const PROJECT_DIRECTORIES: DirectoryEntry[] = [
  {
    path: "app/",
    label: "App Shell & Pages",
    summary: "Root layout, entry view, and future route segments.",
    purpose:
      "Mirrors a clean App Router layout structure so route segments, shared layouts, and page boundaries stay predictable as FILI grows into multi-view workflows.",
    category: "routing",
    keyFiles: [
      {
        name: "app/layout.tsx",
        role: "Shared page shell combining the header, main container, and footer.",
      },
      {
        name: "app/page.tsx",
        role: "Module 1 foundation overview, directory explorer, and readiness guide.",
      },
    ],
  },
  {
    path: "components/",
    label: "Shared Components",
    summary: "Reusable layout and cross-feature interface blocks.",
    purpose:
      "Contains application-wide building blocks shared by multiple domains—such as navigation headers, footers, and layout wrappers—keeping individual features focused on business logic.",
    category: "ui",
    keyFiles: [
      {
        name: "components/layout/app-header.tsx",
        role: "Three-zone top navigation bar with theme switcher.",
      },
      {
        name: "components/layout/app-footer.tsx",
        role: "Quiet project footer with local documentation anchor links.",
      },
    ],
  },
  {
    path: "components/ui/",
    label: "UI Primitives",
    summary: "shadcn/ui accessible building blocks styled with Tailwind v4.",
    purpose:
      "Stores owned, customizable UI primitives configured via components.json. Every control enforces keyboard focus rings, consistent spacing, and semantic color tokens for both light and dark modes.",
    category: "ui",
    keyFiles: [
      {
        name: "components/ui/button.tsx",
        role: "Variant-driven button built with class-variance-authority and Radix Slot.",
      },
      {
        name: "components/ui/card.tsx",
        role: "Single-elevation container primitive with hairline borders.",
      },
      {
        name: "components/ui/input.tsx",
        role: "Accessible form input styled with semantic theme tokens.",
      },
      {
        name: "components/ui/separator.tsx",
        role: "Radix-backed horizontal and vertical hairline divider.",
      },
    ],
  },
  {
    path: "features/",
    label: "Feature Modules",
    summary: "Domain-sliced directories for fitness, nutrition, lifestyle, and AI.",
    purpose:
      "Organizes upcoming product capabilities by domain rather than file type so each module can own its components, hooks, types, and queries without polluting global folders.",
    category: "architecture",
    keyFiles: [
      { name: "features/fitness/README.md", role: "Workout tracking module boundary." },
      { name: "features/nutrition/README.md", role: "Meal and macro logging boundary." },
      { name: "features/lifestyle/README.md", role: "Sleep and habit tracking boundary." },
      { name: "features/ai-coach/README.md", role: "Server-side Gemini coaching boundary." },
      {
        name: "features/foundation/data/architecture.ts",
        role: "Structured metadata powering the Module 1 explorer.",
      },
    ],
  },
  {
    path: "lib/",
    label: "Core Libraries",
    summary: "Shared helpers, environment guards, and Supabase client setup.",
    purpose:
      "Centralizes low-level utilities that have no UI dependency—class merging, public env parsing, and the lazy Supabase browser client singleton.",
    category: "architecture",
    keyFiles: [
      { name: "lib/utils.ts", role: "Provides cn() combining clsx and tailwind-merge." },
      {
        name: "lib/env.ts",
        role: "Validates public client environment variables without hardcoding keys.",
      },
      {
        name: "lib/supabase/client.ts",
        role: "Creates a typed Supabase browser client only when keys are present.",
      },
    ],
  },
  {
    path: "hooks/",
    label: "Custom Hooks",
    summary: "Reusable React hooks for theme state and responsive behavior.",
    purpose:
      "Encapsulates stateful browser interactions outside presentation components so UI files stay concise and testable.",
    category: "architecture",
    keyFiles: [
      {
        name: "hooks/use-theme.ts",
        role: "Manages persistent light/dark theme synced with documentElement.",
      },
      {
        name: "hooks/use-media-query.ts",
        role: "Subscribes cleanly to CSS media queries.",
      },
    ],
  },
  {
    path: "types/",
    label: "TypeScript Types",
    summary: "Shared domain interfaces and Supabase database definitions.",
    purpose:
      "Provides a single source of truth for data shapes shared between UI components, service layers, and PostgreSQL tables.",
    category: "data",
    keyFiles: [
      { name: "types/domain.ts", role: "Shared interfaces for architecture and profiles." },
      {
        name: "types/database.ts",
        role: "Starter typed Supabase Database schema matching SQL migrations.",
      },
    ],
  },
  {
    path: "services/",
    label: "Service Layer",
    summary: "Explicit boundaries for Supabase data access and future AI routes.",
    purpose:
      "Isolates external API calls and throws clear configuration errors when credentials are missing, preventing mock fallbacks or leaked secrets inside components.",
    category: "data",
    keyFiles: [
      {
        name: "services/supabase.service.ts",
        role: "Guards Supabase access until environment variables are configured.",
      },
      {
        name: "services/ai.service.ts",
        role: "Contract for future server-side Gemini API endpoints.",
      },
    ],
  },
  {
    path: "public/",
    label: "Static Assets",
    summary: "Unbundled public files served at the application root.",
    purpose:
      "Holds favicons, manifest assets, and static media referenced directly by root-relative paths.",
    category: "routing",
    keyFiles: [{ name: "public/favicon.svg", role: "Vector brand icon for FILI." }],
  },
  {
    path: "supabase/",
    label: "Database & Migrations",
    summary: "PostgreSQL SQL migrations, RLS policies, and CLI config.",
    purpose:
      "Keeps database schema changes version-controlled alongside application code so environments can be reproduced cleanly through GitHub and the Supabase CLI.",
    category: "data",
    keyFiles: [
      {
        name: "supabase/config.toml",
        role: "Local Supabase CLI project settings.",
      },
      {
        name: "supabase/migrations/0001_initial_schema.sql",
        role: "Starter profiles table with Row Level Security policies.",
      },
      {
        name: "supabase/README.md",
        role: "Step-by-step instructions to link and push migrations.",
      },
    ],
  },
];

export const ENVIRONMENT_VARIABLES = [
  {
    name: "VITE_SUPABASE_URL",
    scope: "Client public",
    purpose: "Project API URL for Supabase browser client initialization.",
  },
  {
    name: "VITE_SUPABASE_ANON_KEY",
    scope: "Client public",
    purpose: "Public anonymous key restricted by PostgreSQL Row Level Security.",
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    scope: "Server only",
    purpose: "Privileged database key for trusted backend routes only.",
  },
  {
    name: "GEMINI_API_KEY",
    scope: "Server only",
    purpose: "Reserved for future server-side AI coaching endpoints.",
  },
];

export const ROADMAP_MODULES: RoadmapModule[] = [
  {
    order: "01",
    title: "Project Setup & Foundation",
    scope: "Architecture, TypeScript, Tailwind CSS v4, shadcn/ui, Lucide, Supabase client & SQL starter, GitHub hygiene.",
    status: "ready",
  },
  {
    order: "02",
    title: "Authentication & User Profiles",
    scope: "Supabase Auth, protected routes, onboarding goals, timezone preferences, profile RLS verification.",
    status: "planned",
  },
  {
    order: "03",
    title: "Fitness & Workout Tracking",
    scope: "Exercise catalog, training templates, live set logging, progressive overload history.",
    status: "planned",
  },
  {
    order: "04",
    title: "Nutrition & Macro Management",
    scope: "Daily meal logs, protein/carb/fat targets, hydration entries, saved recipes.",
    status: "planned",
  },
  {
    order: "05",
    title: "Lifestyle, Sleep & Habits",
    scope: "Sleep duration logs, daily habit checklists, recovery notes, consistency streaks.",
    status: "planned",
  },
  {
    order: "06",
    title: "Analytics & Progress Views",
    scope: "Recharts trend visualizations across training volume, body metrics, and adherence.",
    status: "planned",
  },
  {
    order: "07",
    title: "AI Coaching Integration",
    scope: "Server-side Gemini API endpoints generating personalized plans from real user records.",
    status: "planned",
  },
];
