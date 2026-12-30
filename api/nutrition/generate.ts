import {
  FOOD_DATABASE,
  isFoodCompatibleWithDiet,
} from "../../lib/nutrition/food-database.ts";
import {
  GenerateMealPlanRequestSchema,
  GeneratedMealPlanSchema,
} from "../../lib/nutrition/schema.ts";
import {
  checkRateLimit,
  getGeminiClient,
  handleGeminiError,
  parseJsonBody,
  requireMethod,
  resolveAuthenticatedUserId,
  sendJson,
  withTimeout,
  type ApiRequest,
  type ApiResponse,
} from "../_lib/runtime.ts";

const NUTRITION_MODEL = "gemini-3.5-flash-lite";
const NUTRITION_RATE_LIMIT_MAX = 10;
const NUTRITION_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const NUTRITION_TIMEOUT_MS = 45_000;
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const MEAL_PLAN_JSON_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    scope: { type: "string", enum: ["daily", "weekly"] },
    summary: { type: "string" },
    nutritionGuidance: { type: "string" },
    days: {
      type: "array",
      items: {
        type: "object",
        properties: {
          dayOrder: { type: "integer" },
          dayLabel: {
            type: "string",
            enum: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
          },
          title: { type: "string" },
          nutritionNote: { type: "string" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                mealSlot: {
                  type: "string",
                  enum: ["breakfast", "lunch", "snack", "dinner"],
                },
                foodId: { type: "string" },
                name: { type: "string" },
                servingSize: { type: "string" },
                calories: { type: "number" },
                proteinG: { type: "number" },
                carbsG: { type: "number" },
                fatG: { type: "number" },
                source: { type: "string" },
                selectionReason: { type: "string" },
                alternatives: { type: "array", items: { type: "string" } },
                preparationNote: { type: "string" },
              },
              required: [
                "mealSlot",
                "name",
                "servingSize",
                "calories",
                "proteinG",
                "carbsG",
                "fatG",
                "source",
                "selectionReason",
                "alternatives",
                "preparationNote",
              ],
            },
          },
        },
        required: ["dayOrder", "dayLabel", "title", "nutritionNote", "items"],
      },
    },
  },
  required: ["name", "scope", "summary", "nutritionGuidance", "days"],
};

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!requireMethod(req, res, "POST")) return;

  const verifiedUserId = await resolveAuthenticatedUserId(req);
  if (!verifiedUserId) {
    sendJson(res, 401, {
      error: "Please sign in to generate a personalized meal plan.",
    });
    return;
  }

  const limit = checkRateLimit(
    "nutrition",
    `user:${verifiedUserId}`,
    NUTRITION_RATE_LIMIT_MAX,
    NUTRITION_RATE_LIMIT_WINDOW_MS,
  );
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    sendJson(res, 429, {
      error: `Too many meal plans generated recently. Please wait ${limit.retryAfterSec} seconds before trying again.`,
    });
    return;
  }

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    sendJson(res, bodyResult.status, { error: bodyResult.error });
    return;
  }

  const parsedReq = GenerateMealPlanRequestSchema.safeParse(bodyResult.data);
  if (!parsedReq.success) {
    sendJson(res, 400, {
      error: "Invalid meal plan request.",
      details: parsedReq.error.issues.map((i) => i.message),
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    sendJson(res, 503, {
      error:
        "Gemini API key is not configured on the server. Add GEMINI_API_KEY in your Vercel Environment Variables (or Settings > Secrets) to generate AI meal plans.",
    });
    return;
  }

  const profile = parsedReq.data;
  const allergyTerms = profile.foodAllergies
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);

  const compatibleFoods = FOOD_DATABASE.filter((food) => {
    if (!isFoodCompatibleWithDiet(food, profile.dietType)) return false;
    if (allergyTerms.length === 0) return true;
    const foodAllergens = food.allergens.map((a) => a.toLowerCase());
    const nameLower = food.name.toLowerCase();
    return !allergyTerms.some(
      (term) =>
        foodAllergens.some((a) => a.includes(term) || term.includes(a)) ||
        nameLower.includes(term),
    );
  }).map((food) => ({
    id: food.id,
    name: food.name,
    servingSize: food.servingSize,
    calories: food.calories,
    proteinG: food.proteinG,
    carbsG: food.carbsG,
    fatG: food.fatG,
    category: food.category,
    allergens: food.allergens,
    source: food.source,
  }));

  const expectedDayCount = profile.scope === "weekly" ? 7 : 1;
  const dailyDayLabel =
    profile.preferredDayLabel ?? WEEKDAY_SHORT[new Date().getDay()];

  const systemInstruction = [
    "You are FILI's practical nutrition planning assistant providing general nutrition guidance (not medical nutrition therapy).",
    "Always return valid JSON matching the requested schema.",
    "Rules:",
    profile.scope === "weekly"
      ? "1. Return exactly 7 days ordered Mon=1 through Sun=7."
      : `1. Return exactly ${expectedDayCount} day with dayOrder=1 and dayLabel="${dailyDayLabel}".`,
    "2. Include items across all four slots every day: breakfast, lunch, snack, and dinner (5–8 items per day).",
    "3. Strictly honor dietType, foodAllergies, and dietaryRestrictions.",
    "4. Build meals using the provided verified foodCatalog entries, scaling macros accurately and copying the exact source string.",
    "5. Aim each day's total calories and macros close to the user's targets.",
    "6. Favor everyday affordable Indian staples when preferAffordableIndian is true.",
    "7. Keep selectionReason, preparationNote, and alternatives concise. State in nutritionGuidance that targets are estimates, not medical advice.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    request: profile,
    foodCatalog: compatibleFoods,
  });

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: NUTRITION_MODEL,
        system_instruction: systemInstruction,
        input: `Create a practical ${profile.scope} Indian-friendly meal plan grounded strictly in foodCatalog:\n${userPrompt}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: MEAL_PLAN_JSON_SCHEMA,
        },
        generation_config: {
          thinking_level: "minimal",
        },
        store: false,
      }),
      NUTRITION_TIMEOUT_MS,
      "Meal plan generation timed out. Please try again.",
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      sendJson(res, 502, {
        error: "Gemini returned an empty response. Please try again.",
      });
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      sendJson(res, 502, {
        error: "Generated meal plan could not be parsed as valid JSON. Please try again.",
      });
      return;
    }

    const validatedPlan = GeneratedMealPlanSchema.safeParse(parsedJson);
    if (!validatedPlan.success) {
      sendJson(res, 502, {
        error: "Generated meal plan failed schema validation. Please regenerate.",
      });
      return;
    }

    const normalizedPlan =
      profile.scope === "daily" && validatedPlan.data.days.length > 0
        ? {
            ...validatedPlan.data,
            days: [
              {
                ...validatedPlan.data.days[0],
                dayOrder: 1,
                dayLabel: dailyDayLabel,
              },
            ],
          }
        : validatedPlan.data;

    sendJson(res, 200, { plan: normalizedPlan });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      sendJson(res, 504, { error: err.message });
      return;
    }
    handleGeminiError(res, err, "Unable to generate meal plan right now. Please try again.");
  }
}
