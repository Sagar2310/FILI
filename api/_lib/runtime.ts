import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

export interface ApiResponse {
  statusCode: number;
  setHeader: (name: string, value: string | string[]) => void;
  end: (body?: string) => void;
  write?: (chunk: string) => unknown;
  flushHeaders?: () => void;
  status?: (code: number) => ApiResponse;
  json?: (body: unknown) => void;
}

const MAX_BODY_BYTES = 64 * 1024;
const COACH_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const COACH_RATE_LIMIT_MAX = 15;
const coachRequestTimestamps = new Map<string, number[]>();

export const MEDICAL_WARNING_PATTERN =
  /\b(chest pain|shortness of breath|can'?t breathe|fainting|fainted|passed out|blacked out|severe pain|sharp pain|unbearable pain|heart palpitations|numbness|tingling down|dizziness while|swelling won'?t go down|blood in|vomiting blood|diagnose|prescribe|prescription|insulin dose|eating disorder|starve myself|suicid|self-harm)\b/i;

export function sendJson(res: ApiResponse, status: number, payload: unknown): void {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (typeof res.status === "function" && typeof res.json === "function") {
    const target = res.status(status);
    if (typeof target.json === "function") {
      target.json(payload);
      return;
    }
  }
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

export function writeSseHeaders(res: ApiResponse): void {
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
}

export function sendSseEvent(res: ApiResponse, payload: unknown): void {
  const line = `data: ${JSON.stringify(payload)}\n\n`;
  if (typeof res.write === "function") {
    res.write(line);
  }
}

export function requireMethod(
  req: ApiRequest,
  res: ApiResponse,
  method: "GET" | "POST",
): boolean {
  if ((req.method ?? "").toUpperCase() !== method) {
    res.setHeader("Allow", method);
    sendJson(res, 405, { error: `Method ${req.method ?? "UNKNOWN"} not allowed.` });
    return false;
  }
  return true;
}

export function getHeader(req: ApiRequest, name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(req.headers ?? {})) {
    if (key.toLowerCase() !== lower) continue;
    if (Array.isArray(value)) return value[0];
    return value;
  }
  return undefined;
}

export function getClientIp(req: ApiRequest): string {
  const forwarded = getHeader(req, "x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeader(req, "x-real-ip")?.trim();
  if (realIp) return realIp;
  return req.socket?.remoteAddress || "unknown";
}

export async function parseJsonBody(
  req: ApiRequest,
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
        return { ok: false, status: 413, error: "Request body exceeds size limit." };
      }
      if (!req.body.trim()) {
        return { ok: true, data: {} };
      }
      try {
        return { ok: true, data: JSON.parse(req.body) };
      } catch {
        return { ok: false, status: 400, error: "Invalid JSON request body." };
      }
    }
    if (typeof req.body === "object") {
      try {
        if (Buffer.byteLength(JSON.stringify(req.body), "utf8") > MAX_BODY_BYTES) {
          return { ok: false, status: 413, error: "Request body exceeds size limit." };
        }
      } catch {
        return { ok: false, status: 400, error: "Invalid JSON request body." };
      }
      return { ok: true, data: req.body };
    }
    return { ok: false, status: 400, error: "Unsupported request body format." };
  }

  if (typeof req.on !== "function") {
    return { ok: true, data: {} };
  }

  return await new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (
      result: { ok: true; data: unknown } | { ok: false; status: number; error: string },
    ) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    req.on?.("data", (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk ?? ""), "utf8");
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        finish({ ok: false, status: 413, error: "Request body exceeds size limit." });
        return;
      }
      chunks.push(buf);
    });

    req.on?.("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        finish({ ok: true, data: {} });
        return;
      }
      try {
        finish({ ok: true, data: JSON.parse(raw) });
      } catch {
        finish({ ok: false, status: 400, error: "Invalid JSON request body." });
      }
    });

    req.on?.("error", () => {
      finish({ ok: false, status: 400, error: "Unable to read request body." });
    });
  });
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

export function getSupabaseServerConfig(): { url: string; anonKey: string } | null {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export async function resolveAuthenticatedUserId(req: ApiRequest): Promise<string | null> {
  const authHeader = getHeader(req, "authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const supabaseConfig = getSupabaseServerConfig();
  if (!token || !supabaseConfig) {
    return null;
  }
  try {
    const verifier = createClient(supabaseConfig.url, supabaseConfig.anonKey, {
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

const rateLimitBuckets = new Map<string, Map<string, number[]>>();

export function checkRateLimit(
  bucketName: string,
  key: string,
  maxRequests = COACH_RATE_LIMIT_MAX,
  windowMs = COACH_RATE_LIMIT_WINDOW_MS,
): { allowed: boolean; retryAfterSec: number } {
  let bucket = rateLimitBuckets.get(bucketName);
  if (!bucket) {
    bucket = new Map<string, number[]>();
    rateLimitBuckets.set(bucketName, bucket);
  }

  const now = Date.now();
  const windowStart = now - windowMs;

  // Opportunistic cleanup to keep warm serverless memory bounded
  if (bucket.size > 500) {
    for (const [entryKey, timestamps] of bucket.entries()) {
      const recent = timestamps.filter((ts) => ts > windowStart);
      if (recent.length === 0) {
        bucket.delete(entryKey);
      } else {
        bucket.set(entryKey, recent);
      }
    }
  }

  const existing = (bucket.get(key) ?? []).filter((ts) => ts > windowStart);
  if (existing.length >= maxRequests) {
    const oldestInWindow = existing[0];
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldestInWindow + windowMs - now) / 1000),
    );
    bucket.set(key, existing);
    return { allowed: false, retryAfterSec };
  }
  existing.push(now);
  bucket.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

export function checkCoachRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  return checkRateLimit("coach", key, COACH_RATE_LIMIT_MAX, COACH_RATE_LIMIT_WINDOW_MS);
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = "Request timed out while generating. Please try again.",
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(timeoutMessage);
          err.name = "TimeoutError";
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function handleGeminiError(
  res: ApiResponse,
  err: unknown,
  fallbackMessage: string,
): void {
  const message = err instanceof Error ? err.message : "Upstream AI error";
  const lower = message.toLowerCase();
  if (lower.includes("429") || lower.includes("resource_exhausted")) {
    sendJson(res, 429, {
      error: "AI rate limit reached. Please wait briefly or review your API quota.",
    });
    return;
  }
  if (
    lower.includes("403") ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied")
  ) {
    sendJson(res, 403, {
      error:
        "Gemini API key was rejected. Please verify GEMINI_API_KEY in your server environment variables.",
    });
    return;
  }
  sendJson(res, 502, { error: fallbackMessage });
}
