import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import { Separator } from "@/components/ui/separator";
import { useAppRoute } from "@/hooks/use-app-route";
import { useAuth } from "@/hooks/use-auth";
import { FILI_MEDIA } from "@/lib/sample-data/preview-data";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Set your baseline",
    detail:
      "Capture your primary goal, weekly schedule, preferred training environment, and nutrition targets during onboarding.",
  },
  {
    step: "02",
    title: "Structure your week",
    detail:
      "Follow a calm daily schedule connecting strength sessions, conditioning runs, meal logging, and recovery habits.",
  },
  {
    step: "03",
    title: "Review real patterns",
    detail:
      "Compare training volume against sleep duration and body-weight trends so adjustments stay grounded in evidence.",
  },
  {
    step: "04",
    title: "Adapt with AI guidance",
    detail:
      "Ask the AI coach for practical plan tweaks grounded in your recorded workouts, meals, and recovery logs.",
  },
];

const BENEFITS = [
  {
    title: "One record across training and fuel",
    detail:
      "Stop jumping between a spreadsheet, a macro app, and a habit checklist. Keep sessions, meals, and sleep linked in one workspace.",
  },
  {
    title: "Built for focus during workouts",
    detail:
      "High-contrast typography, clean tabular numbers, and generous spacing let you check sets and rest timers without clutter.",
  },
  {
    title: "Honest progress tracking",
    detail:
      "Clear weekly summaries replace noisy streak pressure and arbitrary vanity scores with measurable volume, adherence, and rest.",
  },
  {
    title: "Ready for real data ownership",
    detail:
      "Architected around typed PostgreSQL schemas and Row Level Security so your personal records remain private once connected.",
  },
];

export default function LandingPage() {
  const { navigate } = useAppRoute();
  const { user, isConfigured } = useAuth();
  const isSignedIn = Boolean(user && isConfigured);

  return (
    <div className="bg-background text-foreground">
      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 md:pb-24 md:pt-16">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-5 animate-fade-up">
            <p className="text-sm font-medium text-muted-foreground">
              Fitness, nutrition, and lifestyle platform
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.06] tracking-tight text-foreground">
              Train with precision. Recover with clarity.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground">
              FILI brings structured workout planning, daily nutrition tracking,
              sleep habits, and intelligent coaching into one calm, disciplined
              interface.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {isSignedIn ? (
                <Button size="lg" onClick={() => navigate("/dashboard")}>
                  Open dashboard
                  <ArrowRight />
                </Button>
              ) : (
                <>
                  <Button size="lg" onClick={() => navigate("/register")}>
                    Get started
                    <ArrowRight />
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate("/login")}
                  >
                    Log in
                  </Button>
                </>
              )}
            </div>
            <p className="mt-8 text-xs text-muted-foreground">
              Workout Planner <span aria-hidden="true">·</span> Diet Planner{" "}
              <span aria-hidden="true">·</span> Daily Tracker{" "}
              <span aria-hidden="true">·</span> AI Coach
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full overflow-hidden rounded-2xl border border-border bg-muted aspect-[16/10] lg:aspect-auto lg:min-h-[420px]">
              <ImageWithFallback
                src={FILI_MEDIA.heroAthlete}
                alt="Athlete preparing inside a sunlit minimalist concrete and oak fitness studio"
                fallbackLabel="FILI Studio"
                className="h-full w-full transition-transform duration-500 hover:scale-[1.02]"
              />
            </div>
          </div>
        </div>
      </section>

      <Separator className="mx-auto max-w-6xl" />

      {/* Product Introduction */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-muted-foreground">
              Product introduction
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-foreground md:text-4xl">
              Designed for people who treat daily health like a craft, not a
              short-term challenge.
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
              Most wellness apps drown you in pop-ups, badges, and disconnected
              logs. FILI replaces visual noise with clear structure across every
              session, meal, and recovery check-in.
            </p>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-border pt-8 md:grid-cols-4">
          {[
            { value: "4", label: "Connected daily domains" },
            { value: "8", label: "Dedicated workspace views" },
            { value: "2", label: "Calibrated light & dark themes" },
            { value: "0", label: "Distractions or pop-up clutter" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="font-mono text-2xl font-medium tabular-nums text-foreground md:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <Separator className="mx-auto max-w-6xl" />

      {/* Key Features — Asymmetric Editorial Bento Grid */}
      <section id="features" className="scroll-mt-20 mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-muted-foreground">Key features</p>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            Every pillar of daily performance in one quiet system.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Dominant Feature Card */}
          <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card lg:col-span-7">
            <div className="aspect-[16/10] overflow-hidden bg-muted">
              <ImageWithFallback
                src={FILI_MEDIA.strengthStudio}
                alt="Minimalist strength studio with Olympic barbell and calibrated steel plates"
                fallbackLabel="Workout Planner"
                className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-6 md:p-8">
              <div>
                <h3 className="font-display text-xl font-semibold text-foreground">
                  Workout Planner &amp; Set Logging
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  Organize push, pull, lower-body, and conditioning blocks with
                  clean target loads, rest intervals, and progressive volume
                  tracking.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate(isSignedIn ? "/dashboard/workouts" : "/login")}
                className="mt-5 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:underline cursor-pointer"
              >
                {isSignedIn ? "Open workout planner" : "Sign in to plan workouts"}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>

          {/* Secondary Stacked Pair */}
          <div className="grid grid-cols-1 gap-6 lg:col-span-5">
            <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
              <div className="aspect-[16/9] overflow-hidden bg-muted">
                <ImageWithFallback
                  src={FILI_MEDIA.nutritionMeal}
                  alt="Balanced seared salmon, black rice, avocado, and greens meal bowl"
                  fallbackLabel="Diet Planner"
                  className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-6">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Diet Planner &amp; Macro Balance
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Track daily meals, protein targets, carbohydrates, fats, and
                  hydration without bloated food databases.
                </p>
                <button
                  type="button"
                  onClick={() => navigate(isSignedIn ? "/dashboard/nutrition" : "/login")}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline cursor-pointer"
                >
                  {isSignedIn ? "Open diet planner" : "Sign in to plan meals"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>

            <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
              <div className="aspect-[16/9] overflow-hidden bg-muted">
                <ImageWithFallback
                  src={FILI_MEDIA.recoveryRun}
                  alt="Distance runner pacing along a calm coastal concrete promenade at dawn"
                  fallbackLabel="Daily Tracker"
                  className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-6">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Health Tracking &amp; Habits
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  Record sleep duration, resting heart rate, water intake, and
                  daily recovery routines in seconds.
                </p>
                <button
                  type="button"
                  onClick={() => navigate(isSignedIn ? "/dashboard/tracker" : "/login")}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline cursor-pointer"
                >
                  {isSignedIn ? "Open daily tracker" : "Sign in to track daily habits"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>

      <Separator className="mx-auto max-w-6xl" />

      {/* How It Works */}
      <section id="how-it-works" className="scroll-mt-20 mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-muted-foreground">How it works</p>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            From first check-in to sustainable rhythm.
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div key={item.step} className="border-t border-border pt-5">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {item.step}.
              </span>
              <h3 className="mt-3 font-display text-base font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <Separator className="mx-auto max-w-6xl" />

      {/* Benefits */}
      <section id="benefits" className="scroll-mt-20 mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-medium text-muted-foreground">Benefits</p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
              Clarity that compounds week after week.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Every layout choice reduces friction so consistency becomes the
              default outcome rather than extra effort.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 lg:col-span-8">
            {BENEFITS.map((benefit) => (
              <div key={benefit.title} className="border-t border-border pt-5">
                <h3 className="font-display text-base font-semibold text-foreground">
                  {benefit.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {benefit.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Separator className="mx-auto max-w-6xl" />

      {/* AI Fitness Coach Introduction */}
      <section id="ai-coach" className="scroll-mt-20 mx-auto max-w-6xl px-6 py-16 md:py-24">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="overflow-hidden rounded-2xl border border-border bg-muted aspect-[4/3] lg:col-span-5 lg:aspect-auto">
            <ImageWithFallback
              src={FILI_MEDIA.aiCoachStudio}
              alt="Minimalist fitness tablet and anodized aluminum training timer on a stone desk"
              fallbackLabel="AI Fitness Coach"
              className="h-full w-full"
            />
          </div>

          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-xs font-medium text-muted-foreground">
              AI fitness coach
            </p>
            <h2 className="mt-3 font-display text-2xl font-semibold leading-tight tracking-tight text-foreground md:text-3xl">
              Adaptive recommendations grounded in your actual logs.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
              The FILI AI Coach helps you adjust weekly volume, swap exercises
              around fatigue, and suggest macro-aligned meals grounded in your
              saved logs and goals.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button onClick={() => navigate(isSignedIn ? "/dashboard/coach" : "/login")}>
                {isSignedIn ? "Open AI coach" : "Sign in for AI coach"}
                <ArrowRight />
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate(isSignedIn ? "/dashboard/progress" : "/register")}
              >
                {isSignedIn ? "View progress analytics" : "Create free account"}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Separator className="mx-auto max-w-6xl" />

      {/* Call To Action */}
      <section className="mx-auto max-w-6xl px-6 py-20 md:py-28">
        <div className="rounded-2xl border border-border bg-card px-8 py-14 text-center md:px-14">
          <h2 className="mx-auto max-w-2xl font-display text-2xl font-semibold tracking-tight text-foreground md:text-4xl">
            Build a calmer, more consistent training rhythm.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground md:text-base">
            Create your account to personalize your workout plan, nutrition
            targets, daily check-ins, and progress analytics in one workspace.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              size="lg"
              onClick={() => navigate(isSignedIn ? "/dashboard" : "/register")}
            >
              {isSignedIn ? "Go to dashboard" : "Get started"}
              <ArrowRight />
            </Button>
            {!isSignedIn && (
              <Button
                variant="outline"
                size="lg"
                onClick={() => navigate("/login")}
              >
                Log in
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
