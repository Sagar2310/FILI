import {
  CoachChatRequestSchema,
  CoachChatResponseSchema,
} from "../../lib/coach/schema.ts";
import { FOOD_DATABASE } from "../../lib/nutrition/food-database.ts";
import {
  MEDICAL_WARNING_PATTERN,
  checkCoachRateLimit,
  getClientIp,
  getGeminiClient,
  getHeader,
  getSupabaseServerConfig,
  handleGeminiError,
  parseJsonBody,
  requireMethod,
  resolveAuthenticatedUserId,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from "../_lib/runtime.ts";

const COACH_CHAT_JSON_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    category: {
      type: "string",
      enum: [
        "general",
        "nutrition",
        "workout",
        "progress",
        "substitution",
        "safety_referral",
      ],
    },
    safetyFlag: { type: "boolean" },
    professionalReferral: { type: "string", nullable: true },
    actionableTips: { type: "array", items: { type: "string" } },
    usedContext: { type: "array", items: { type: "string" } },
  },
  required: [
    "reply",
    "category",
    "safetyFlag",
    "professionalReferral",
    "actionableTips",
    "usedContext",
  ],
};

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!requireMethod(req, res, "POST")) return;

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    sendJson(res, bodyResult.status, { error: bodyResult.error });
    return;
  }

  const parsedReq = CoachChatRequestSchema.safeParse(bodyResult.data);
  if (!parsedReq.success) {
    sendJson(res, 400, {
      error: "Invalid coach message request.",
      details: parsedReq.error.issues.map((i) => i.message),
    });
    return;
  }

  // Bind rate limiting to verified user ID when authenticated, otherwise client IP
  const verifiedUserId = await resolveAuthenticatedUserId(req);
  const rateKey = verifiedUserId ? `user:${verifiedUserId}` : `ip:${getClientIp(req)}`;
  const limit = checkCoachRateLimit(rateKey);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSec));
    sendJson(res, 429, {
      error: `Too many messages sent recently. Please wait ${limit.retryAfterSec} seconds before asking again.`,
    });
    return;
  }

  // Reject unverified context claims when caller supplies a bearer token that fails verification
  const hasAuthHeader = Boolean(getHeader(req, "authorization"));
  const supabaseConfiguredOnServer = Boolean(getSupabaseServerConfig());
  if (hasAuthHeader && supabaseConfiguredOnServer && !verifiedUserId) {
    sendJson(res, 401, {
      error: "Your session could not be verified. Please sign in again.",
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    sendJson(res, 503, {
      error:
        "Gemini API key is not configured on the server. Add GEMINI_API_KEY in your Vercel Environment Variables (or Settings > Secrets) to chat with the AI Fitness Coach.",
    });
    return;
  }

  const { message, history, context } = parsedReq.data;
  const redFlagDetected = MEDICAL_WARNING_PATTERN.test(message);

  // Provide compact verified reference food values for substitutions
  const referenceFoods = FOOD_DATABASE.map((f) => ({
    name: f.name,
    serving: f.servingSize,
    kcal: f.calories,
    proteinG: f.proteinG,
    carbsG: f.carbsG,
    fatG: f.fatG,
    dietTags: f.dietTags,
    source: f.source,
  }));

  const systemInstruction = [
    "You are FILI's personal AI fitness and nutrition companion.",
    "Always return valid JSON matching the requested schema.",
    "Strict rules:",
    "1. Use ONLY the authenticated user's provided saved records in userContext. NEVER invent, guess, or fabricate progress numbers, weights, calories eaten, workouts completed, or medical history that are not present in userContext.",
    "2. If a requested metric is missing or null in userContext (e.g., no weight entries, no active workout plan, no daily protein target), state that plainly and suggest logging it in the appropriate FILI module.",
    "3. Give practical, encouraging, concise advice for nutrition, Indian food substitutions, missed workouts, shortening workouts, affordable high-protein meals, and progress reviews.",
    "4. For food substitutions (like chicken to paneer, soya, tofu, dal, or eggs), ground macro comparisons in the provided referenceFoods table and respect the user's dietType and allergies.",
    "5. MEDICAL & SAFETY BOUNDARY: You must NEVER diagnose diseases, prescribe treatments or medications, or tell users to push through sharp pain or acute injury.",
    "6. If the user describes medical symptoms, acute injury, chest pain, dizziness, severe pain, disordered eating, or asks for diagnosis/medication, set safetyFlag to true, category to 'safety_referral', and write a clear professionalReferral directing them to a qualified physician, physiotherapist, or registered dietitian.",
    "7. Populate usedContext with short labels describing ONLY the fields you actually referenced (e.g., 'Protein target', 'Active workout plan', '7-day workout logs', 'Food preferences'). If no userContext was provided, return an empty array [].",
    "8. Keep reply warm, plain-spoken, and well-structured (roughly 2-5 short sentences or clean paragraphs). Put up to 4 concise next steps in actionableTips.",
  ].join("\n");

  const promptPayload = JSON.stringify({
    currentQuestion: message,
    recentConversation: history.slice(-10),
    userContext: context ?? null,
    referenceFoods,
    redFlagDetected,
  });

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: `Respond safely and accurately as FILI's AI Fitness Coach to currentQuestion using ONLY the provided userContext and referenceFoods:\n\n${promptPayload}`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: COACH_CHAT_JSON_SCHEMA,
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
        error: "Coach response could not be parsed cleanly. Please try again.",
      });
      return;
    }

    const validated = CoachChatResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      sendJson(res, 502, {
        error: "Coach response failed validation. Please try again.",
      });
      return;
    }

    // Enforce hard server-side safety flag if urgent medical terms appeared
    const responseData = redFlagDetected
      ? {
          ...validated.data,
          category: "safety_referral" as const,
          safetyFlag: true,
          professionalReferral:
            validated.data.professionalReferral ||
            "If you are experiencing pain, dizziness, shortness of breath, or other concerning symptoms, please pause exercise and consult a qualified doctor or physiotherapist. Seek urgent medical care for severe symptoms.",
        }
      : validated.data;

    sendJson(res, 200, { response: responseData });
  } catch (err) {
    handleGeminiError(res, err, "Unable to reach AI Fitness Coach right now. Please try again.");
  }
}
