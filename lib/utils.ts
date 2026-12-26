import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges conditional Tailwind CSS class names safely using clsx and tailwind-merge.
 * Used across all shadcn/ui primitives and feature components.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
