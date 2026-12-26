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
  | "/dashboard/settings";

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

function parseHashRoute(): AppRoute {
  if (typeof window === "undefined") {
    return "/";
  }
  const raw = window.location.hash.replace(/^#/, "").trim();
  const normalized = (raw.startsWith("/") ? raw : `/${raw}`).split("?")[0];
  if (VALID_ROUTES.includes(normalized as AppRoute)) {
    return normalized as AppRoute;
  }
  return "/";
}

interface AppRouteContextValue {
  route: AppRoute;
  navigate: (nextRoute: AppRoute, sectionId?: string) => void;
}

const AppRouteContext = createContext<AppRouteContextValue | null>(null);

export function AppRouteProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<AppRoute>(parseHashRoute);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, sectionId?: string) => {
    const nextHash = nextRoute === "/" ? "" : `#${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, "", nextHash || "#/");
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
  }, []);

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
