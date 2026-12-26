import type { SyntheticEvent } from "react";
import {
  FALLBACK_EXERCISE_ICON_URL,
  FALLBACK_FOOD_ICON_URL,
  getExerciseImageUrl,
  getFoodImageUrl,
} from "@/lib/media/images";
import { cn } from "@/lib/utils";

interface FoodThumbnailProps {
  foodName: string;
  alt?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const FOOD_SIZE_CLASSES = {
  xs: "h-9 w-9",
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-16 w-16",
} as const;

export function FoodThumbnail({
  foodName,
  alt,
  size = "md",
  className,
}: FoodThumbnailProps) {
  const src = getFoodImageUrl(foodName);

  const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (img.dataset.fallbackApplied === "1") return;
    img.dataset.fallbackApplied = "1";
    img.src = FALLBACK_FOOD_ICON_URL;
  };

  return (
    <img
      src={src}
      alt={alt ?? foodName}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={handleError}
      className={cn(
        "aspect-square shrink-0 rounded-xl border border-border/60 bg-muted object-cover",
        FOOD_SIZE_CLASSES[size],
        className,
      )}
    />
  );
}

interface ExerciseThumbnailProps {
  exerciseName: string;
  muscleGroup?: string | null;
  gender?: string | null;
  alt?: string;
  className?: string;
}

export function ExerciseThumbnail({
  exerciseName,
  muscleGroup,
  gender,
  alt,
  className,
}: ExerciseThumbnailProps) {
  const src = getExerciseImageUrl(exerciseName, muscleGroup, gender);

  const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (img.dataset.fallbackApplied === "1") return;
    img.dataset.fallbackApplied = "1";
    img.src = FALLBACK_EXERCISE_ICON_URL;
  };

  return (
    <img
      key={src}
      src={src}
      alt={alt ?? `${exerciseName} ${muscleGroup ? `(${muscleGroup})` : ""}`.trim()}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={handleError}
      className={cn(
        "aspect-[16/9] shrink-0 rounded-xl border border-border/60 bg-muted object-cover",
        className,
      )}
    />
  );
}
