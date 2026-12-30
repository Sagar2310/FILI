import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type AppRoute =
  | "/"
  | "/login"
  | "/register"
  | "/forgot-password"
  | "/reset-password"
  | "/onboarding"
  | "/dashboard"
  | "/dashboard/profile"
  | "/dashboard/workouts"
  | "/dashboard/nutrition"
  | "/dashboard/tracker"
  | "/dashboard/coach"
  | "/dashboard/progress"
  | "/dashboard/household"
  | "/dashboard/settings"
  | "/404";

const VALID_ROUTES: readonly AppRoute[] = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/onboarding",
  "/dashboard",
  "/dashboard/profile",
  "/dashboard/workouts",
  "/dashboard/nutrition",
  "/dashboard/tracker",
  "/dashboard/coach",
  "/dashboard/progress",
  "/dashboard/household",
  "/dashboard/settings",
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  "/": "FILI — Fitness, Nutrition & Lifestyle",
  "/login": "Log in — FILI",
  "/register": "Create account — FILI",
  "/forgot-password": "Forgot password — FILI",
  "/reset-password": "Reset password — FILI",
  "/onboarding": "Onboarding — FILI",
  "/dashboard": "Overview — FILI",
  "/dashboard/profile": "My Profile — FILI",
  "/dashboard/workouts": "Workout Planner — FILI",
  "/dashboard/nutrition": "Diet Planner — FILI",
  "/dashboard/tracker": "Daily Tracker — FILI",
  "/dashboard/coach": "AI Fitness Coach — FILI",
  "/dashboard/progress": "Progress Analytics — FILI",
  "/dashboard/household": "Household — FILI",
  "/dashboard/settings": "Settings — FILI",
  "/404": "Page not found — FILI",
};

const AUTH_CALLBACK_HASH_PATTERN =
  /(?:^|[#&?])(access_token|refresh_token|id_token|provider_token|error_description|error_code|type=(?:recovery|signup|invite|magiclink))=/i;

function normalizePathname(raw: string): string {
  const withoutQuery = raw.split("?")[0].split("#")[0].trim();
  const withLeadingSlash = withoutQuery.startsWith("/")
    ? withoutQuery
    : `/${withoutQuery}`;
  if (withLeadingSlash.length > 1 && withLeadingSlash.endsWith("/")) {
    return withLeadingSlash.slice(0, -1);
  }
  return withLeadingSlash || "/";
}

function parseBrowserRoute(): AppRoute {
  if (typeof window === "undefined") {
    return "/";
  }

  const pathname = normalizePathname(window.location.pathname);
  if (pathname !== "/" && VALID_ROUTES.includes(pathname as AppRoute)) {
    return pathname as AppRoute;
  }

  // Support legacy bookmarked hash routes (e.g. /#/dashboard) when not an auth token fragment
  const hash = window.location.hash;
  if (hash.startsWith("#/") && !AUTH_CALLBACK_HASH_PATTERN.test(hash)) {
    const legacyPath = normalizePathname(hash.slice(1));
    if (VALID_ROUTES.includes(legacyPath as AppRoute)) {
      return legacyPath as AppRoute;
    }
    return "/404";
  }

  if (pathname === "/") {
    return "/";
  }
  return "/404";
}

export interface NavigateOptions {
  replace?: boolean;
}

interface AppRouteContextValue {
  route: AppRoute;
  navigate: (nextRoute: AppRoute, sectionId?: string, options?: NavigateOptions) => void;
}

const AppRouteContext = createContext<AppRouteContextValue | null>(null);

export function AppRouteProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(parseBrowserRoute);

  useEffect(() => {
    document.title = ROUTE_TITLES[route] ?? "FILI";
  }, [route]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseBrowserRoute());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback(
    (nextRoute: AppRoute, sectionId?: string, options?: NavigateOptions) => {
      const currentPath = normalizePathname(window.location.pathname);
      const hasFragmentOrQuery = Boolean(window.location.hash || window.location.search);

      if (options?.replace) {
        if (currentPath !== nextRoute || hasFragmentOrQuery) {
          window.history.replaceState(null, "", nextRoute);
        }
      } else if (currentPath !== nextRoute || hasFragmentOrQuery) {
        window.history.pushState(null, "", nextRoute);
      }

      setRoute(nextRoute);

      if (sectionId) {
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
          }
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [],
  );

  return (
    <AppRouteContext.Provider value={{ route, navigate }}>
      {children}
    </AppRouteContext.Provider>
  );
}

export function useAppRoute() {
  const ctx = useContext(AppRouteContext);
  if (!ctx) {
    throw new Error("useAppRoute must be used inside AppRouteProvider");
  }
  return ctx;
}
