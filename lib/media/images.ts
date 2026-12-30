/**
 * Curated food & workout media helpers plus client-side profile avatar compression.
 *
 * Uses verified live Unsplash photo URLs and bundled local assets (under /src/assets/images/)
 * paired with lightweight inline SVG data-URI fallbacks so thumbnails load fast and never
 * show a broken image box.
 */

const FOOD_FALLBACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="12" fill="#f1f5f9"/><g stroke="#64748b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M40 34v22a10 10 0 0 0 20 0V34"/><path d="M50 34v52"/><path d="M80 34v52"/><path d="M80 34c-8 0-12 8-12 20h12"/></g></svg>`;
const EXERCISE_FALLBACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120" viewBox="0 0 200 120" fill="none"><rect width="200" height="120" rx="12" fill="#f1f5f9"/><g stroke="#64748b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M54 60h92"/><path d="M68 42v36"/><path d="M132 42v36"/><path d="M54 49v22"/><path d="M146 49v22"/></g></svg>`;

export const FALLBACK_FOOD_ICON_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(FOOD_FALLBACK_SVG)}`;
export const FALLBACK_EXERCISE_ICON_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(EXERCISE_FALLBACK_SVG)}`;

const DEFAULT_FOOD_PHOTO =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=240&h=240&fit=crop&q=80";

const DEFAULT_EXERCISE_PHOTO =
  "https://images.unsplash.com/photo-1627483298606-cf54c61779a9?w=400&h=225&fit=crop&q=80";

interface MediaRule {
  keywords: readonly string[];
  url: string;
}

const CURATED_FOOD_RULES: readonly MediaRule[] = [
  {
    keywords: ["protein shake", "whey", "smoothie", "shake"],
    url: "/src/assets/images/food_protein_shake_1798265117896.jpg",
  },
  {
    keywords: ["chicken", "poultry", "breast"],
    url: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=240&h=240&fit=crop&q=80",
  },
  {
    keywords: ["salmon", "fish", "rohu", "tuna", "mackerel", "cod"],
    url: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=240&h=240&fit=crop&q=80",
  },
  {
    keywords: ["egg", "omelet", "omelette", "bhurji"],
    url: "/src/assets/images/food_eggs_1798265097533.jpg",
  },
  {
    keywords: ["paneer", "cottage cheese", "tofu", "soya", "soy chunk"],
    url: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=240&h=240&fit=crop&q=80",
  },
  {
    keywords: ["oat", "porridge", "muesli", "granola"],
    url: "https://images.unsplash.com/photo-1517673132405-a56a62b18caf?w=240&h=240&fit=crop&q=80",
  },
  {
    keywords: ["banana", "plantain"],
    url: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=240&h=240&fit=crop&q=80",
  },
  {
    keywords: ["apple", "guava", "amrood", "pear", "fruit", "berry", "mango"],
    url: "/src/assets/images/food_apple_fruit_1798265099504.jpg",
  },
  {
    keywords: ["curd", "dahi", "yogurt", "yoghurt", "raita", "lassi"],
    url: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=240&h=240&fit=crop&q=80",
  },
  {
    keywords: ["milk", "doodh"],
    url: "/src/assets/images/food_milk_1798265119119.jpg",
  },
  {
    keywords: ["paratha"],
    url: "/src/assets/images/food_paratha_1798608505952.jpg",
  },
  {
    keywords: ["roti", "chapati", "phulka", "chilla", "bhakri", "naan", "flatbread"],
    url: "/src/assets/images/food_roti_1798265099841.jpg",
  },
  {
    keywords: ["dal", "lentil", "moong", "toor", "masoor", "sambar", "khichdi"],
    url: "/src/assets/images/food_dal_1798265101165.jpg",
  },
  {
    keywords: ["rajma", "chole", "kidney bean", "chickpea", "kadhi", "curry"],
    url: "/src/assets/images/food_rajma_chole_1798265100952.jpg",
  },
  {
    keywords: ["chana", "peanut", "almond", "walnut", "nut", "seed", "makhana"],
    url: "/src/assets/images/food_chana_nuts_1798265120469.jpg",
  },
  {
    keywords: ["poha", "upma"],
    url: "/src/assets/images/food_poha_1798608506446.jpg",
  },
  {
    keywords: ["rice", "chawal", "pulao", "biryani", "quinoa"],
    url: "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=240&h=240&fit=crop&q=80",
  },
  {
    keywords: ["salad", "sabzi", "vegetable", "palak", "spinach", "cucumber", "tomato", "carrot", "broccoli", "green"],
    url: "/src/assets/images/food_salad_veg_1798265099857.jpg",
  },
];

export type ProfileGenderPreference = "male" | "female" | "other";

const NEUTRAL_STUDIO_PHOTO =
  "/src/assets/images/feature_strength_studio_1798108849693.jpg";

export function normalizeExerciseGender(
  gender?: string | null,
): ProfileGenderPreference {
  const normalized = (gender ?? "").trim().toLowerCase();
  if (normalized === "male") return "male";
  if (normalized === "female") return "female";
  return "other";
}

const MALE_EXERCISE_IMAGES = {
  push: "/src/assets/images/workout_male_push_1798266279289.jpg",
  pull: "/src/assets/images/workout_male_pull_1798266280908.jpg",
  legs: "/src/assets/images/workout_male_legs_1798266282007.jpg",
  deadlift: "/src/assets/images/workout_male_deadlift_1798608506928.jpg",
  lunges: "/src/assets/images/workout_male_lunges_1798608519252.jpg",
  arms: "/src/assets/images/workout_male_arms_1798266280982.jpg",
  cardio: "/src/assets/images/workout_male_cardio_1798266282807.jpg",
  recovery: "/src/assets/images/workout_male_recovery_1798266282508.jpg",
  core: NEUTRAL_STUDIO_PHOTO,
  default: "/src/assets/images/workout_male_push_1798266279289.jpg",
} as const;

const FEMALE_EXERCISE_IMAGES = {
  push: "/src/assets/images/workout_push_1798265116371.jpg",
  pull: "/src/assets/images/workout_pull_1798265118526.jpg",
  legs: "/src/assets/images/workout_legs_1798265137532.jpg",
  deadlift: "/src/assets/images/workout_female_deadlift_1798608526363.jpg",
  lunges: "/src/assets/images/workout_female_lunges_1798608507181.jpg",
  arms: "/src/assets/images/workout_arms_1798265138215.jpg",
  cardio: "/src/assets/images/workout_cardio_1798265137242.jpg",
  recovery: "/src/assets/images/workout_recovery_1798265136924.jpg",
  core: "/src/assets/images/workout_core_1798265138106.jpg",
  default: "/src/assets/images/workout_push_1798265116371.jpg",
} as const;

const OTHER_EXERCISE_IMAGES = {
  push: NEUTRAL_STUDIO_PHOTO,
  pull: "/src/assets/images/workout_male_pull_1798266280908.jpg",
  legs: "/src/assets/images/workout_legs_1798265137532.jpg",
  deadlift: "/src/assets/images/workout_male_deadlift_1798608506928.jpg",
  lunges: "/src/assets/images/workout_female_lunges_1798608507181.jpg",
  arms: "/src/assets/images/workout_arms_1798265138215.jpg",
  cardio: "/src/assets/images/feature_recovery_run_1798108850305.jpg",
  recovery: "/src/assets/images/workout_male_recovery_1798266282508.jpg",
  core: NEUTRAL_STUDIO_PHOTO,
  default: NEUTRAL_STUDIO_PHOTO,
} as const;

type ExerciseCategory = keyof typeof MALE_EXERCISE_IMAGES;

interface CategoryRule {
  category: Exclude<ExerciseCategory, "default">;
  keywords: readonly string[];
  queryTerm: string;
}

/**
 * Ordered so primary compound training splits (deadlift/hinge, lunges, legs,
 * pull, push, cardio, arms) ALWAYS win over secondary modifiers like "core" or
 * "mobility" — preventing unrelated exercises or days from repeating the same photo.
 */
const EXERCISE_CATEGORY_RULES: readonly CategoryRule[] = [
  {
    category: "recovery",
    keywords: ["active recovery", "full rest", "rest day", "recovery day"],
    queryTerm: "stretching,mobility",
  },
  {
    category: "deadlift",
    keywords: ["deadlift", "rdl", "romanian", "hip hinge", "good morning", "hamstring"],
    queryTerm: "deadlift,hamstrings",
  },
  {
    category: "lunges",
    keywords: ["lunge", "split squat", "step-up", "step up", "glute bridge", "hip thrust", "glute"],
    queryTerm: "lunges,glutes",
  },
  {
    category: "legs",
    keywords: [
      "squat",
      "leg",
      "quad",
      "calf",
      "lower body",
      "lower",
    ],
    queryTerm: "squat,legs",
  },
  {
    category: "pull",
    keywords: [
      "pull-up",
      "pullup",
      "chin-up",
      "lat pulldown",
      "pulldown",
      "cable row",
      "face pull",
      "pull-apart",
      "rear delt",
      "upper back",
      "back",
      "row",
      "pull",
      "lat",
    ],
    queryTerm: "back,pullup",
  },
  {
    category: "push",
    keywords: [
      "bench",
      "chest",
      "push-up",
      "pushup",
      "push",
      "pec",
      "incline",
      "decline",
      "chest fly",
      "dip",
    ],
    queryTerm: "chest,workout",
  },
  {
    category: "cardio",
    keywords: [
      "cardio",
      "conditioning",
      "tempo run",
      "run",
      "jog",
      "zone 2",
      "hiit",
      "cycling",
      "bike",
      "aerobic",
      "sprint",
      "cardiovascular",
    ],
    queryTerm: "running,cardio",
  },
  {
    category: "arms",
    keywords: [
      "bicep",
      "tricep",
      "curl",
      "lateral raise",
      "overhead press",
      "shoulder press",
      "shoulder",
      "deltoid",
      "arms",
      "arm",
    ],
    queryTerm: "biceps,arms",
  },
  {
    category: "recovery",
    keywords: [
      "recovery",
      "rest",
      "stretch",
      "mobility",
      "yoga",
      "cooldown",
      "warm-up",
      "warmup",
      "flexibility",
    ],
    queryTerm: "stretching,recovery",
  },
  {
    category: "core",
    keywords: ["core", "plank", "dead bug", "abs", "abdominal", "crunch", "hollow"],
    queryTerm: "core,abs",
  },
  {
    category: "push",
    keywords: ["upper body", "upper"],
    queryTerm: "chest,workout",
  },
];

function matchExerciseCategory(
  exerciseName: string,
  muscleGroup?: string | null,
): { category: ExerciseCategory; queryTerm: string } {
  const name = exerciseName.trim().toLowerCase();
  const focus = (muscleGroup ?? "").trim().toLowerCase();
  const combined = `${name} ${focus}`.trim();
  if (!combined) {
    return { category: "default", queryTerm: "strength,workout" };
  }

  for (const rule of EXERCISE_CATEGORY_RULES) {
    if (rule.keywords.some((kw) => name.includes(kw))) {
      return { category: rule.category, queryTerm: rule.queryTerm };
    }
  }
  for (const rule of EXERCISE_CATEGORY_RULES) {
    if (rule.keywords.some((kw) => focus.includes(kw))) {
      return { category: rule.category, queryTerm: rule.queryTerm };
    }
  }

  return { category: "default", queryTerm: "strength,workout" };
}

/**
 * Builds a gender-aware keyword query (e.g. "fitness,male,chest,workout" vs
 * "fitness,female,chest,workout") for dynamic image integrations.
 */
export function getExerciseImageSearchQuery(
  exerciseName: string,
  muscleGroup?: string | null,
  gender?: string | null,
): string {
  const pref = normalizeExerciseGender(gender);
  const { queryTerm } = matchExerciseCategory(exerciseName, muscleGroup);
  if (pref === "male") return `fitness,male,${queryTerm}`;
  if (pref === "female") return `fitness,female,${queryTerm}`;
  return `fitness,${queryTerm}`;
}

/**
 * Returns a reliable, fast food thumbnail URL matched against curated Indian & global staples.
 * Always pair with `FALLBACK_FOOD_ICON_URL` via `onError` for graceful offline/network fallback.
 */
export function getFoodImageUrl(foodName: string): string {
  const normalized = foodName.trim().toLowerCase();
  if (!normalized) return DEFAULT_FOOD_PHOTO;

  for (const rule of CURATED_FOOD_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.url;
    }
  }

  return DEFAULT_FOOD_PHOTO;
}

/**
 * Returns a gender-matched workout/exercise image from separate curated local sets
 * (`male` / `female` / `other`) so cards never repeat the wrong gender or fall into
 * broken external links. Always pair with `FALLBACK_EXERCISE_ICON_URL` via `onError`.
 */
export function getExerciseImageUrl(
  exerciseName: string,
  muscleGroup?: string | null,
  gender?: string | null,
): string {
  const pref = normalizeExerciseGender(gender);
  const { category } = matchExerciseCategory(exerciseName, muscleGroup);
  const palette =
    pref === "male"
      ? MALE_EXERCISE_IMAGES
      : pref === "female"
        ? FEMALE_EXERCISE_IMAGES
        : OTHER_EXERCISE_IMAGES;
  return palette[category] ?? palette.default ?? DEFAULT_EXERCISE_PHOTO;
}

// --- Client-Side Profile Gender Sync Helpers ---

export const PROFILE_GENDER_EVENT = "fili:profile-gender-updated";
const PROFILE_GENDER_STORAGE_PREFIX = "fili:profile-gender:";

export function getProfileGenderStorageKey(userId?: string | null): string {
  return `${PROFILE_GENDER_STORAGE_PREFIX}${userId || "preview"}`;
}

export function loadStoredProfileGender(
  userId?: string | null,
): ProfileGenderPreference | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getProfileGenderStorageKey(userId));
    if (raw === "male" || raw === "female" || raw === "other") return raw;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredProfileGender(
  gender: string | null | undefined,
  userId?: string | null,
): void {
  if (typeof window === "undefined") return;
  const normalized = normalizeExerciseGender(gender);
  try {
    window.localStorage.setItem(getProfileGenderStorageKey(userId), normalized);
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(
    new CustomEvent(PROFILE_GENDER_EVENT, {
      detail: { userId: userId || "preview", gender: normalized },
    }),
  );
}

// --- Client-Side Profile Photo Compression & localStorage Helpers ---

export const PROFILE_PHOTO_EVENT = "fili:profile-photo-updated";
const PROFILE_PHOTO_STORAGE_PREFIX = "fili:profile-photo:";
const MAX_AVATAR_DIMENSION = 150;
const MAX_TARGET_DATA_URL_BYTES = 15 * 1024;

export function getProfilePhotoStorageKey(userId?: string | null): string {
  return `${PROFILE_PHOTO_STORAGE_PREFIX}${userId || "preview"}`;
}

export function loadStoredProfilePhoto(userId?: string | null): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getProfilePhotoStorageKey(userId));
    return raw && raw.startsWith("data:image/") ? raw : null;
  } catch {
    return null;
  }
}

export function saveStoredProfilePhoto(
  dataUrl: string,
  userId?: string | null,
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(getProfilePhotoStorageKey(userId), dataUrl);
  window.dispatchEvent(
    new CustomEvent(PROFILE_PHOTO_EVENT, { detail: { userId: userId || "preview" } }),
  );
}

export function removeStoredProfilePhoto(userId?: string | null): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(getProfilePhotoStorageKey(userId));
  window.dispatchEvent(
    new CustomEvent(PROFILE_PHOTO_EVENT, { detail: { userId: userId || "preview" } }),
  );
}

export function estimateDataUrlSizeKb(dataUrl: string): number {
  const base64Part = dataUrl.split(",")[1] ?? "";
  const bytes = Math.floor((base64Part.length * 3) / 4);
  return Math.round((bytes / 1024) * 10) / 10;
}

/**
 * Compresses an uploaded image file client-side via an offscreen HTML5 canvas
 * to max 150x150px JPEG (starting at quality 0.7) so it stays under ~15KB in localStorage.
 */
export function compressProfileImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please choose a valid image file (JPG, PNG, or WebP)."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      reject(new Error("Could not read the selected image file."));
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        reject(new Error("This image could not be processed. Try another photo."));
      };
      img.onload = () => {
        const scale = Math.min(
          1,
          MAX_AVATAR_DIMENSION / img.naturalWidth,
          MAX_AVATAR_DIMENSION / img.naturalHeight,
        );
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Your browser could not initialize image compression."));
          return;
        }

        // Fill white backdrop so transparent PNGs convert cleanly to JPEG
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL("image/jpeg", 0.7);

        // If an unusually detailed image exceeds ~15KB, step quality down slightly
        if (dataUrl.length > MAX_TARGET_DATA_URL_BYTES * 1.37) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.52);
        }
        if (dataUrl.length > MAX_TARGET_DATA_URL_BYTES * 1.37) {
          const smallCanvas = document.createElement("canvas");
          const smallScale = Math.min(1, 120 / img.naturalWidth, 120 / img.naturalHeight);
          smallCanvas.width = Math.max(1, Math.round(img.naturalWidth * smallScale));
          smallCanvas.height = Math.max(1, Math.round(img.naturalHeight * smallScale));
          const sCtx = smallCanvas.getContext("2d");
          if (sCtx) {
            sCtx.fillStyle = "#ffffff";
            sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
            sCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
            dataUrl = smallCanvas.toDataURL("image/jpeg", 0.5);
          }
        }

        resolve(dataUrl);
      };
      img.src = typeof reader.result === "string" ? reader.result : "";
    };
    reader.readAsDataURL(file);
  });
}
