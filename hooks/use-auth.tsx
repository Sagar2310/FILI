import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { authService, type AuthActionResult } from "@/services/auth.service";
import { clearAccountSnapshotCache } from "@/services/account.service";
import { useAppRoute } from "@/hooks/use-app-route";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  isRecoveryMode: boolean;
  signOut: () => Promise<AuthActionResult>;
  clearRecoveryMode: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeLegacyOAuthDoubleHash(): {
  hasAuthCallback: boolean;
  isRecoveryCallback: boolean;
} {
  if (typeof window === "undefined") {
    return { hasAuthCallback: false, isRecoveryCallback: false };
  }

  let hash = window.location.hash;
  // Handle any cached redirect URLs that produce /#/dashboard#access_token=...
  const secondHashIndex = hash.indexOf("#", 1);
  if (secondHashIndex !== -1 && hash.startsWith("#/")) {
    const legacyRoutePart = hash.slice(1, secondHashIndex).split("?")[0];
    const tokenFragment = hash.slice(secondHashIndex);
    const nextPath = legacyRoutePart.startsWith("/") ? legacyRoutePart : "/";
    window.history.replaceState(null, "", `${nextPath}${tokenFragment}`);
    hash = tokenFragment;
  }

  const search = window.location.search;
  const isRecoveryCallback = /(?:^|[#&?])type=recovery(?:&|$)/i.test(hash) ||
    /(?:^|[?&])type=recovery(?:&|$)/i.test(search);
  const hasTokenInHash =
    /(?:^|[#&])(access_token|refresh_token|id_token|provider_token)=/i.test(hash);
  const hasPkceCode = /(?:^|[?&])code=/.test(search);

  return {
    hasAuthCallback: hasTokenInHash || hasPkceCode,
    isRecoveryCallback,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { navigate } = useAppRoute();
  const isConfigured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isConfigured);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const authCallbackRef = useRef<{
    pending: boolean;
    isRecovery: boolean;
  } | null>(null);

  useEffect(() => {
    // Normalize any double-hash OAuth callback before creating the Supabase client
    // so detectSessionInUrl parses #access_token=... reliably.
    if (authCallbackRef.current === null) {
      const detected = normalizeLegacyOAuthDoubleHash();
      authCallbackRef.current = {
        pending: detected.hasAuthCallback,
        isRecovery: detected.isRecoveryCallback,
      };
    }

    const client = getSupabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const completeAuthRedirect = (isRecovery: boolean) => {
      if (authCallbackRef.current) {
        authCallbackRef.current.pending = false;
      }
      if (isRecovery) {
        setIsRecoveryMode(true);
        navigate("/reset-password", undefined, { replace: true });
      } else {
        navigate("/dashboard", undefined, { replace: true });
      }
    };

    client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) {
          return;
        }
        setSession(data.session);
        setLoading(false);

        if (data.session && authCallbackRef.current?.pending) {
          completeAuthRedirect(authCallbackRef.current.isRecovery);
        }
      })
      .catch(() => {
        if (mounted) {
          setSession(null);
          setLoading(false);
        }
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) {
        return;
      }
      setSession(nextSession);
      setLoading(false);

      if (event === "PASSWORD_RECOVERY") {
        completeAuthRedirect(true);
        return;
      }

      if (
        nextSession &&
        authCallbackRef.current?.pending &&
        (event === "SIGNED_IN" || event === "INITIAL_SESSION")
      ) {
        completeAuthRedirect(authCallbackRef.current.isRecovery);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  const signOut = useCallback(async () => {
    const result = await authService.signOut();
    if (result.ok) {
      clearAccountSnapshotCache();
      setSession(null);
      setIsRecoveryMode(false);
      navigate("/login");
    }
    return result;
  }, [navigate]);

  const clearRecoveryMode = useCallback(() => {
    setIsRecoveryMode(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        loading,
        isConfigured,
        isRecoveryMode,
        signOut,
        clearRecoveryMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
