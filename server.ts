import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { EXERCISE_LIBRARY } from "./lib/workouts/exercise-library.ts";
import {
  GenerateWorkoutRequestSchema,
  GeneratedWorkoutPlanSchema,
} from "./lib/workouts/schema.ts";
import {
  FOOD_DATABASE,
  isFoodCompatibleWithDiet,
} from "./lib/nutrition/food-database.ts";
import {
  GenerateMealPlanRequestSchema,
  GeneratedMealPlanSchema,
} from "./lib/nutrition/schema.ts";
import {
  COACH_SYSTEM_INSTRUCTION,
  buildCompactReferenceFoods,
  classifyCoachTopic,
  compactCoachContext,
  deriveUsedContextLabels,
} from "./lib/coach/prompt-helpers.ts";
import {
  CoachChatRequestSchema,
  CoachChatResponseSchema,
} from "./lib/coach/schema.ts";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === "production";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

// Per-user / IP sliding-window rate limiter (15 coach messages per 5 minutes)
const COACH_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const COACH_RATE_LIMIT_MAX = 15;
const coachRequestTimestamps = new Map<string, number[]>();

function checkCoachRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - COACH_RATE_LIMIT_WINDOW_MS;
  const existing = (coachRequestTimestamps.get(key) ?? []).filter(
    (ts) => ts > windowStart,
  );
  if (existing.length >= COACH_RATE_LIMIT_MAX) {
    const oldestInWindow = existing[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldestInWindow + COACH_RATE_LIMIT_WINDOW_MS - now) / 1000),
    );
    coachRequestTimestamps.set(key, existing);
    return { allowed: false, retryAfterSec };
  }
  existing.push(now);
  coachRequestTimestamps.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

const MEDICAL_WARNING_PATTERN =
  /\b(chest pain|shortness of breath|can'?t breathe|fainting|fainted|passed out|blacked out|severe pain|sharp pain|unbearable pain|heart palpitations|numbness|tingling down|dizziness while|swelling won'?t go down|blood in|vomiting blood|diagnose|prescribe|prescription|insulin dose|eating disorder|starve myself|suicid|self-harm)\b/i;

async function resolveAuthenticatedUserId(req: express.Request): Promise<string | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!token || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  try {
    const verifier = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await verifier.auth.getUser(token);
    if (error || !data.user) {
      return null;
    }
    return data.user.id;
  } catch {
    return null;
  }
}

const WORKOUT_PLAN_JSON_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string", description: "Concise weekly workout plan title." },
    summary: { type: "string", description: "2-sentence overview of how the split fits the user." },
    safetyNote: {
      type: "string",
      description:
        "Clear general fitness guidance note emphasizing recovery, listening to your body, and never exercising through pain.",
    },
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
          focus: { type: "string" },
          isRecoveryDay: { type: "boolean" },
          estimatedDurationMin: { type: "integer" },
          warmupGuidance: { type: "string" },
          cooldownGuidance: { type: "string" },
          exercises: {
            type: "array",
            items: {
              type: "object",
              properties: {
                exerciseId: { type: "string" },
                exerciseName: { type: "string" },
                targetMuscle: { type: "string" },
                secondaryMuscles: { type: "array", items: { type: "string" } },
                equipment: {
                  type: "string",
                  enum: [
                    "barbell",
                    "dumbbell",
                    "bodyweight",
                    "machine",
                    "cable",
                    "band",
                    "cardio",
                  ],
                },
                difficulty: {
                  type: "string",
                  enum: ["beginner", "intermediate", "advanced"],
                },
                sets: { type: "integer" },
                reps: { type: "string" },
                restSec: { type: "integer" },
                instructions: { type: "string" },
                selectionReason: { type: "string" },
                alternatives: { type: "array", items: { type: "string" } },
              },
              required: [
                "exerciseId",
                "exerciseName",
                "targetMuscle",
                "secondaryMuscles",
                "equipment",
                "difficulty",
                "sets",
                "reps",
                "restSec",
                "instructions",
                "selectionReason",
                "alternatives",
              ],
            },
          },
        },
        required: [
          "dayOrder",
          "dayLabel",
          "title",
          "focus",
          "isRecoveryDay",
          "estimatedDurationMin",
          "warmupGuidance",
          "cooldownGuidance",
          "exercises",
        ],
      },
    },
  },
  required: ["name", "summary", "safetyNote", "days"],
};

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

const DEFAULT_SAFETY_REFERRAL =
  "If you are experiencing pain, dizziness, shortness of breath, or other concerning symptoms, please pause exercise and consult a qualified doctor or physiotherapist. Seek urgent medical care for severe symptoms.";

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/workouts/generate", async (req, res) => {
    const parsedReq = GenerateWorkoutRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        error: "Invalid workout plan request.",
        details: parsedReq.error.issues.map((i) => i.message),
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate AI workout plans.",
      });
      return;
    }

    const profile = parsedReq.data;
    const compactCatalog = EXERCISE_LIBRARY.map((ex) => ({
      id: ex.id,
      name: ex.name,
      targetMuscle: ex.targetMuscle,
      secondaryMuscles: ex.secondaryMuscles,
      equipment: ex.equipment,
      difficulty: ex.difficulty,
      contraindications: ex.contraindications,
      alternatives: ex.alternatives,
    }));

    const systemInstruction = [
      "You are FILI's workout programming assistant providing general fitness guidance (not medical advice).",
      "Always return valid JSON matching the requested schema.",
      "Rules:",
      "1. Always return exactly 7 days ordered Mon (1) through Sun (7).",
      "2. Schedule training sessions on the user's selected availableDays and mark remaining days as recovery days (isRecoveryDay: true, exercises: [] or light mobility guidance).",
      "3. Strictly exclude exercises that conflict with reported injuries, exercise limitations, or health restrictions.",
      "4. Cap weekly and per-session volume conservatively based on experience level (beginner: 3-4 exercises, 2-3 sets; intermediate: 4-5 exercises, 3-4 sets; advanced: 5-6 exercises, 3-4 sets).",
      "5. Prefer exercises from the provided exercise catalog using their exact id as exerciseId and include alternatives IDs from the catalog.",
      "6. Keep selectionReason concise and explain WHY the movement suits the user's goal, experience, equipment, or safety profile.",
      "7. Always include practical warmupGuidance and cooldownGuidance for every day, and emphasize never exercising through pain in safetyNote.",
    ].join("\n");

    const userPrompt = JSON.stringify({
      request: profile,
      exerciseCatalog: compactCatalog,
    });

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: systemInstruction,
        input: `Create a safe, structured 7-day weekly workout plan tailored to this user profile and exercise catalog:\n\n${userPrompt}`,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: WORKOUT_PLAN_JSON_SCHEMA,
        },
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: "Gemini returned an empty response. Please try again.",
        });
        return;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: "Generated plan could not be parsed as valid JSON. Please try again.",
        });
        return;
      }

      const validatedPlan = GeneratedWorkoutPlanSchema.safeParse(parsedJson);
      if (!validatedPlan.success) {
        res.status(502).json({
          error: "Generated workout plan failed schema validation. Please regenerate.",
        });
        return;
      }

      res.json({ plan: validatedPlan.data });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upstream AI error";
      const lower = message.toLowerCase();
      if (lower.includes("429") || lower.includes("resource_exhausted")) {
        res.status(429).json({
          error:
            "AI rate limit reached. Please wait briefly or review your quota in Settings > Secrets.",
        });
        return;
      }
      if (lower.includes("403") || lower.includes("api_key_invalid") || lower.includes("permission_denied")) {
        res.status(403).json({
          error:
            "Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      res.status(502).json({
        error: "Unable to generate workout plan right now. Please try again.",
      });
    }
  });

  app.post("/api/nutrition/generate", async (req, res) => {
    const parsedReq = GenerateMealPlanRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        error: "Invalid meal plan request.",
        details: parsedReq.error.issues.map((i) => i.message),
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate AI meal plans.",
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
        res.status(502).json({
          error: "Gemini returned an empty response. Please try again.",
        });
        return;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: "Generated meal plan could not be parsed as valid JSON. Please try again.",
        });
        return;
      }

      const validatedPlan = GeneratedMealPlanSchema.safeParse(parsedJson);
      if (!validatedPlan.success) {
        res.status(502).json({
          error: "Generated meal plan failed schema validation. Please regenerate.",
        });
        return;
      }

      res.json({ plan: validatedPlan.data });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upstream AI error";
      const lower = message.toLowerCase();
      if (lower.includes("429") || lower.includes("resource_exhausted")) {
        res.status(429).json({
          error:
            "AI rate limit reached. Please wait briefly or review your quota in Settings > Secrets.",
        });
        return;
      }
      if (
        lower.includes("403") ||
        lower.includes("api_key_invalid") ||
        lower.includes("permission_denied")
      ) {
        res.status(403).json({
          error:
            "Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      res.status(502).json({
        error: "Unable to generate meal plan right now. Please try again.",
      });
    }
  });

  app.post("/api/coach/chat", async (req, res) => {
    const parsedReq = CoachChatRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        error: "Invalid coach message request.",
        details: parsedReq.error.issues.map((i) => i.message),
      });
      return;
    }

    // Bind rate limiting to verified user ID when authenticated, otherwise client IP
    const verifiedUserId = await resolveAuthenticatedUserId(req);
    const rateKey = verifiedUserId ? `user:${verifiedUserId}` : `ip:${req.ip || "unknown"}`;
    const limit = checkCoachRateLimit(rateKey);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSec));
      res.status(429).json({
        error: `Too many messages sent recently. Please wait ${limit.retryAfterSec} seconds before asking again.`,
      });
      return;
    }

    // Reject unverified context claims when caller supplies a bearer token that fails verification
    const hasAuthHeader = Boolean(req.headers.authorization);
    const supabaseConfiguredOnServer = Boolean(
      process.env.VITE_SUPABASE_URL?.trim() &&
        process.env.VITE_SUPABASE_ANON_KEY?.trim(),
    );
    if (hasAuthHeader && supabaseConfiguredOnServer && !verifiedUserId) {
      res.status(401).json({
        error: "Your session could not be verified. Please sign in again.",
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to chat with the AI Fitness Coach.",
      });
      return;
    }

    const { message, history, context, stream: wantStream } = parsedReq.data;
    const acceptHeader = req.headers.accept ?? "";
    const shouldStream =
      Boolean(wantStream) || acceptHeader.toLowerCase().includes("text/event-stream");

    const redFlagDetected = MEDICAL_WARNING_PATTERN.test(message);
    const compactContext = compactCoachContext(context);
    const referenceFoods = buildCompactReferenceFoods(
      message,
      context?.nutritionPreferences?.dietType,
    );
    const recentHistory = history.slice(-6).map((turn) => ({
      r: turn.role === "user" ? "u" : "a",
      c: turn.content.slice(0, 600),
    }));

    const promptObj: Record<string, unknown> = { q: message };
    if (recentHistory.length > 0) promptObj.history = recentHistory;
    if (compactContext) promptObj.userContext = compactContext;
    if (referenceFoods) promptObj.referenceFoods = referenceFoods;
    if (redFlagDetected) promptObj.safetyAlert = true;

    const userInput = JSON.stringify(promptObj);
    const category = classifyCoachTopic(message, redFlagDetected);
    const usedContext = deriveUsedContextLabels(context);

    const buildFinalResponse = (replyText: string) => {
      const cleaned = replyText.trim();
      return CoachChatResponseSchema.parse({
        reply:
          cleaned.length >= 5
            ? cleaned.slice(0, 3200)
            : "I'm ready to help—could you rephrase your question briefly?",
        category,
        safetyFlag: redFlagDetected,
        professionalReferral: redFlagDetected ? DEFAULT_SAFETY_REFERRAL : null,
        actionableTips: [],
        usedContext,
      });
    };

    if (shouldStream) {
      let headersSent = false;
      try {
        const interactionStream = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          system_instruction: COACH_SYSTEM_INSTRUCTION,
          input: userInput,
          generation_config: {
            thinking_level: "minimal",
            max_output_tokens: 900,
          },
          stream: true,
          store: false,
        });

        res.status(200);
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");
        res.flushHeaders();
        headersSent = true;

        let accumulated = "";
        for await (const event of interactionStream) {
          if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
            accumulated += event.delta.text;
            res.write(`data: ${JSON.stringify({ type: "delta", text: event.delta.text })}\n\n`);
          }
        }

        if (!accumulated.trim()) {
          res.write(
            `data: ${JSON.stringify({ type: "error", error: "Gemini returned an empty response. Please try again." })}\n\n`,
          );
          res.end();
          return;
        }

        res.write(
          `data: ${JSON.stringify({ type: "done", response: buildFinalResponse(accumulated) })}\n\n`,
        );
        res.end();
      } catch (err) {
        if (headersSent) {
          const errMsg = err instanceof Error ? err.message : "Upstream AI error";
          const lower = errMsg.toLowerCase();
          const friendly =
            lower.includes("429") || lower.includes("resource_exhausted")
              ? "AI rate limit reached. Please wait briefly or review your quota in Settings > Secrets."
              : "Unable to finish the reply right now. Please try again.";
          res.write(`data: ${JSON.stringify({ type: "error", error: friendly })}\n\n`);
          res.end();
          return;
        }
        const errMsg = err instanceof Error ? err.message : "Upstream AI error";
        const lower = errMsg.toLowerCase();
        if (lower.includes("429") || lower.includes("resource_exhausted")) {
          res.status(429).json({
            error:
              "AI rate limit reached. Please wait briefly or review your quota in Settings > Secrets.",
          });
          return;
        }
        if (
          lower.includes("403") ||
          lower.includes("api_key_invalid") ||
          lower.includes("permission_denied")
        ) {
          res.status(403).json({
            error:
              "Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.",
          });
          return;
        }
        res.status(502).json({
          error: "Unable to reach AI Fitness Coach right now. Please try again.",
        });
      }
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-3.5-flash-lite",
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: userInput,
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: 900,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: "Gemini returned an empty response. Please try again.",
        });
        return;
      }

      res.json({ response: buildFinalResponse(rawText) });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Upstream AI error";
      const lower = errMsg.toLowerCase();
      if (lower.includes("429") || lower.includes("resource_exhausted")) {
        res.status(429).json({
          error:
            "AI rate limit reached. Please wait briefly or review your quota in Settings > Secrets.",
        });
        return;
      }
      if (
        lower.includes("403") ||
        lower.includes("api_key_invalid") ||
        lower.includes("permission_denied")
      ) {
        res.status(403).json({
          error:
            "Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      res.status(502).json({
        error: "Unable to reach AI Fitness Coach right now. Please try again.",
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FILI server running on http://localhost:${PORT}`);
  });
}

void startServer();
