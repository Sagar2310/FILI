import { EXERCISE_LIBRARY } from "../../lib/workouts/exercise-library.ts";
import {
  GenerateWorkoutRequestSchema,
  GeneratedWorkoutPlanSchema,
} from "../../lib/workouts/schema.ts";
import {
  getGeminiClient,
  handleGeminiError,
  parseJsonBody,
  requireMethod,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from "../_lib/runtime.ts";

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

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!requireMethod(req, res, "POST")) return;

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    sendJson(res, bodyResult.status, { error: bodyResult.error });
    return;
  }

  const parsedReq = GenerateWorkoutRequestSchema.safeParse(bodyResult.data);
  if (!parsedReq.success) {
    sendJson(res, 400, {
      error: "Invalid workout plan request.",
      details: parsedReq.error.issues.map((i) => i.message),
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    sendJson(res, 503, {
      error:
        "Gemini API key is not configured on the server. Add GEMINI_API_KEY in your Vercel Environment Variables (or Settings > Secrets) to generate AI workout plans.",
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
        error: "Generated plan could not be parsed as valid JSON. Please try again.",
      });
      return;
    }

    const validatedPlan = GeneratedWorkoutPlanSchema.safeParse(parsedJson);
    if (!validatedPlan.success) {
      sendJson(res, 502, {
        error: "Generated workout plan failed schema validation. Please regenerate.",
      });
      return;
    }

    sendJson(res, 200, { plan: validatedPlan.data });
  } catch (err) {
    handleGeminiError(res, err, "Unable to generate workout plan right now. Please try again.");
  }
}
