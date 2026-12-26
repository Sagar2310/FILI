import { useCallback, useEffect, useState } from "react";
import {
  PROFILE_GENDER_EVENT,
  getProfileGenderStorageKey,
  loadStoredProfileGender,
  normalizeExerciseGender,
  saveStoredProfileGender,
  type ProfileGenderPreference,
} from "@/lib/media/images";

/**
 * Keeps the user's selected gender preference synced across My Profile,
 * Workout Planner, and Exercise modals so photos update immediately on change.
 */
export function useProfileGender(
  userId?: string | null,
  fallbackGender?: string | null,
) {
  const [storedGender, setStoredGender] = useState<ProfileGenderPreference | null>(
    () => loadStoredProfileGender(userId),
  );

  useEffect(() => {
    setStoredGender(loadStoredProfileGender(userId));

    const handleLocalUpdate = () => {
      setStoredGender(loadStoredProfileGender(userId));
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === getProfileGenderStorageKey(userId)) {
        setStoredGender(loadStoredProfileGender(userId));
      }
    };

    window.addEventListener(PROFILE_GENDER_EVENT, handleLocalUpdate);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(PROFILE_GENDER_EVENT, handleLocalUpdate);
      window.removeEventListener("storage", handleStorage);
    };
  }, [userId]);

  const setGenderPreference = useCallback(
    (nextGender: string | null | undefined) => {
      const normalized = normalizeExerciseGender(nextGender);
      saveStoredProfileGender(normalized, userId);
      setStoredGender(normalized);
    },
    [userId],
  );

  const gender: ProfileGenderPreference = storedGender
    ? storedGender
    : normalizeExerciseGender(fallbackGender);

  return { gender, storedGender, setGenderPreference };
}
