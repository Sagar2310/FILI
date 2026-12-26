import {
  COACH_SYSTEM_INSTRUCTION,
  buildCompactReferenceFoods,
  classifyCoachTopic,
  compactCoachContext,
  deriveUsedContextLabels,
} from "../../lib/coach/prompt-helpers.ts";
import {
  CoachChatRequestSchema,
  CoachChatResponseSchema,
} from "../../lib/coach/schema.ts";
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
  sendSseEvent,
  writeSseHeaders,
  type ApiRequest,
  type ApiResponse,
} from "../_lib/runtime.ts";

const DEFAULT_SAFETY_REFERRAL =
  "If you are experiencing pain, dizziness, shortness of breath, or other concerning symptoms, please pause exercise and consult a qualified doctor or physiotherapist. Seek urgent medical care for severe symptoms.";

const COACH_MODEL = "gemini-3.5-flash-lite";
const COACH_MAX_OUTPUT_TOKENS = 900;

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

  const { message, history, context, stream: wantStream } = parsedReq.data;
  const acceptHeader = getHeader(req, "accept") ?? "";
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

  if (shouldStream && typeof res.write === "function") {
    let headersSent = false;
    try {
      const interactionStream = await ai.interactions.create({
        model: COACH_MODEL,
        system_instruction: COACH_SYSTEM_INSTRUCTION,
        input: userInput,
        generation_config: {
          thinking_level: "minimal",
          max_output_tokens: COACH_MAX_OUTPUT_TOKENS,
        },
        stream: true,
        store: false,
      });

      writeSseHeaders(res);
      headersSent = true;

      let accumulated = "";
      for await (const event of interactionStream) {
        if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
          accumulated += event.delta.text;
          sendSseEvent(res, { type: "delta", text: event.delta.text });
        }
      }

      if (!accumulated.trim()) {
        sendSseEvent(res, {
          type: "error",
          error: "Gemini returned an empty response. Please try again.",
        });
        res.end();
        return;
      }

      sendSseEvent(res, {
        type: "done",
        response: buildFinalResponse(accumulated),
      });
      res.end();
    } catch (err) {
      if (headersSent) {
        const errMsg = err instanceof Error ? err.message : "Upstream AI error";
        const lower = errMsg.toLowerCase();
        const friendly =
          lower.includes("429") || lower.includes("resource_exhausted")
            ? "AI rate limit reached. Please wait briefly or review your API quota."
            : "Unable to finish the reply right now. Please try again.";
        sendSseEvent(res, { type: "error", error: friendly });
        res.end();
        return;
      }
      handleGeminiError(res, err, "Unable to reach AI Fitness Coach right now. Please try again.");
    }
    return;
  }

  // Non-streaming JSON fallback using the same fast compact prompt
  try {
    const interaction = await ai.interactions.create({
      model: COACH_MODEL,
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      input: userInput,
      generation_config: {
        thinking_level: "minimal",
        max_output_tokens: COACH_MAX_OUTPUT_TOKENS,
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

    sendJson(res, 200, { response: buildFinalResponse(rawText) });
  } catch (err) {
    handleGeminiError(res, err, "Unable to reach AI Fitness Coach right now. Please try again.");
  }
}
