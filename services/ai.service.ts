import { coachService } from "@/services/coach.service";
import type { CoachChatResponse } from "@/lib/coach/schema";

export interface AiServiceRequest {
  prompt: string;
}

export async function requestAiCoaching(
  payload: AiServiceRequest,
): Promise<CoachChatResponse> {
  return coachService.sendMessage({
    message: payload.prompt,
    history: [],
    context: null,
  });
}
