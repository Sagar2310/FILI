import { ProtectedRoute } from "@/components/auth/protected-route";
import LandingPage from "@/features/landing/landing-page";
import LoginPage from "@/features/auth/login-page";
import RegisterPage from "@/features/auth/register-page";
import ForgotPasswordPage from "@/features/auth/forgot-password-page";
import ResetPasswordPage from "@/features/auth/reset-password-page";
import OnboardingPage from "@/features/onboarding/onboarding-page";
import DashboardOverviewPage from "@/features/dashboard/overview-page";
import ProfilePage from "@/features/dashboard/profile-page";
import WorkoutPage from "@/features/fitness/workout-page";
import NutritionPage from "@/features/nutrition/nutrition-page";
import HealthTrackingPage from "@/features/lifestyle/health-tracking-page";
import AiCoachPage from "@/features/ai-coach/ai-coach-page";
import ProgressPage from "@/features/progress/progress-page";
import HouseholdPage from "@/features/household/household-page";
import SettingsPage from "@/features/settings/settings-page";
import { useAppRoute } from "@/hooks/use-app-route";
import type { Theme } from "@/hooks/use-theme";

interface AppRouterViewProps {
  theme: Theme;
  onToggleTheme: () => void;
}

export default function AppRouterView({
  theme,
  onToggleTheme,
}: AppRouterViewProps) {
  const { route } = useAppRoute();

  switch (route) {
    case "/login":
      return <LoginPage />;
    case "/register":
      return <RegisterPage />;
    case "/forgot-password":
      return <ForgotPasswordPage />;
    case "/reset-password":
      return <ResetPasswordPage />;
    case "/onboarding":
      return (
        <ProtectedRoute>
          <OnboardingPage />
        </ProtectedRoute>
      );
    case "/dashboard":
      return (
        <ProtectedRoute>
          <DashboardOverviewPage />
        </ProtectedRoute>
      );
    case "/dashboard/profile":
      return (
        <ProtectedRoute>
          <ProfilePage />
        </ProtectedRoute>
      );
    case "/dashboard/workouts":
      return (
        <ProtectedRoute>
          <WorkoutPage />
        </ProtectedRoute>
      );
    case "/dashboard/nutrition":
      return (
        <ProtectedRoute>
          <NutritionPage />
        </ProtectedRoute>
      );
    case "/dashboard/tracker":
      return (
        <ProtectedRoute>
          <HealthTrackingPage />
        </ProtectedRoute>
      );
    case "/dashboard/coach":
      return (
        <ProtectedRoute>
          <AiCoachPage />
        </ProtectedRoute>
      );
    case "/dashboard/progress":
      return (
        <ProtectedRoute>
          <ProgressPage />
        </ProtectedRoute>
      );
    case "/dashboard/household":
      return (
        <ProtectedRoute>
          <HouseholdPage />
        </ProtectedRoute>
      );
    case "/dashboard/settings":
      return (
        <ProtectedRoute>
          <SettingsPage theme={theme} onToggleTheme={onToggleTheme} />
        </ProtectedRoute>
      );
    case "/":
    default:
      return <LandingPage />;
  }
}
