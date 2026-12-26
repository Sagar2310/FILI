import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const { navigate } = useAppRoute();
  const isConfigured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isConfigured);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;

    client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) {
          return;
        }
        setSession(data.session);
        setLoading(false);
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
        setIsRecoveryMode(true);
        navigate("/reset-password");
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
