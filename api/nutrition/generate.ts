import {
  FOOD_DATABASE,
  isFoodCompatibleWithDiet,
} from "../../lib/nutrition/food-database.ts";
import {
  GenerateMealPlanRequestSchema,
  GeneratedMealPlanSchema,
} from "../../lib/nutrition/schema.ts";
import {
  getGeminiClient,
  handleGeminiError,
  parseJsonBody,
  requireMethod,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from "../_lib/runtime.ts";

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
  const compatibleFoods = FOOD_DATABASE.filter((food) =>
    isFoodCompatibleWithDiet(food, profile.dietType),
  ).map((food) => ({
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

  const systemInstruction = [
    "You are FILI's practical nutrition planning assistant providing general nutrition guidance (not medical nutrition therapy).",
    "Always return valid JSON matching the requested schema.",
    "Rules:",
    `1. Return exactly ${expectedDayCount} day(s) in the days array (if weekly, Mon=1 through Sun=7; if daily, dayOrder=1).`,
    "2. Include items across all four slots every day: breakfast, lunch, snack, and dinner (roughly 5–10 food items per day).",
    "3. Strictly honor dietType (vegetarian excludes meat/fish/egg; vegan excludes meat/fish/egg/dairy; eggetarian excludes meat/fish; non-vegetarian allows all compatible foods).",
    "4. Strictly avoid all listed foodAllergies and dietaryRestrictions.",
    "5. Build meals using the provided verified foodCatalog entries wherever possible. Scale macros mathematically when choosing multiple servings (e.g., 2 rotis = 2x values) and copy the exact source string from foodCatalog. Do NOT invent ungrounded nutritional values.",
    "6. Aim each day's total calories and macros reasonably close to the user's estimated targets.",
    "7. When preferAffordableIndian is true, favor everyday affordable Indian staples (roti, dal, rajma, chole, rice, curd, paneer/tofu/soya, eggs/chicken/fish if allowed, oats, banana/apple/guava, seasonal vegetables).",
    "8. Adapt preparationNote to the user's scheduleNote when provided (e.g., quick breakfasts, batch-prepped dal/rice).",
    "9. Explain clearly in selectionReason why each meal supports the user's goal, protein target, or schedule, and list 2–3 practical alternatives.",
    "10. In nutritionGuidance, state clearly that targets and portions are practical estimates, not medical advice.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    request: profile,
    foodCatalog: compatibleFoods,
  });

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: `Create a practical, editable ${profile.scope} Indian-friendly meal plan grounded strictly in the provided foodCatalog:\n\n${userPrompt}`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: MEAL_PLAN_JSON_SCHEMA,
      },
      generation_config: {
        thinking_level: "low",
      },
      store: false,
    });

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

    sendJson(res, 200, { plan: validatedPlan.data });
  } catch (err) {
    handleGeminiError(res, err, "Unable to generate meal plan right now. Please try again.");
  }
}
