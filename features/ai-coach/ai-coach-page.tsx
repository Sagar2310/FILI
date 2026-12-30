import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Circle,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PreviewNotice } from "@/components/ui/preview-notice";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import type { CoachCategory, CoachContext } from "@/lib/coach/schema";
import {
  coachService,
  type CoachConversationRow,
  type CoachMessageRow,
  type ContextSummaryItem,
} from "@/services/coach.service";
import { cn } from "@/lib/utils";

const SUGGESTED_PROMPTS = [
  "How much protein should I consume today?",
  "What should I eat after my workout?",
  "Can I replace chicken with paneer?",
  "I missed today's workout. What should I do?",
  "Can you make my workout shorter?",
  "How am I progressing?",
  "Suggest an affordable high-protein meal.",
];

const QUICK_CHIPS = [
  { label: "Today's protein target", prompt: "How much protein should I consume today?" },
  { label: "Swap a meal", prompt: "Can you suggest a healthy swap for one of my meals today?" },
  { label: "Shorten my workout", prompt: "Can you make my workout shorter?" },
];

const CATEGORY_LABELS: Record<CoachCategory, string> = {
  general: "General guidance",
  nutrition: "Nutrition",
  workout: "Workout",
  progress: "Progress review",
  substitution: "Food substitution",
  safety_referral: "Health & safety note",
};

interface DisplayMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  category: CoachCategory | null;
  safetyFlag: boolean;
  professionalReferral: string | null;
  actionableTips: string[];
  usedContext: string[];
  createdAt: string;
}

function mapRowToDisplay(row: CoachMessageRow): DisplayMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    category: row.category,
    safetyFlag: row.safety_flag,
    professionalReferral: row.professional_referral,
    actionableTips: row.actionable_tips ?? [],
    usedContext: row.used_context ?? [],
    createdAt: row.created_at,
  };
}

function deriveConversationTitle(firstMessage: string): string {
  const cleaned = firstMessage.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 54) return cleaned;
  return `${cleaned.slice(0, 51)}...`;
}

export default function AiCoachPage() {
  const { user, isConfigured } = useAuth();
  const isLive = Boolean(user && isConfigured);

  const [conversations, setConversations] = useState<CoachConversationRow[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [context, setContext] = useState<CoachContext | null>(null);
  const [contextSummary, setContextSummary] = useState<ContextSummaryItem[]>([]);

  const [prompt, setPrompt] = useState("");
  const [loadingInit, setLoadingInit] = useState(isLive);
  const [refreshingContext, setRefreshingContext] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sendPhase, setSendPhase] = useState<"idle" | "checking" | "writing" | "streaming">("idle");
  const [error, setError] = useState<string | null>(null);
  const [historyWarning, setHistoryWarning] = useState<string | null>(null);

  const sending = sendPhase !== "idle";
  const contextLoadedAtRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    scrollToBottom();
  }, [messages, sendPhase, scrollToBottom]);

  const loadInitialState = useCallback(async () => {
    if (!isLive) {
      setConversations([]);
      setActiveConversationId(null);
      setContext(null);
      setContextSummary([]);
      setLoadingInit(false);
      setHistoryWarning(null);
      return;
    }

    setLoadingInit(true);
    setError(null);
    setHistoryWarning(null);

    try {
      const [ctxResult, convResult] = await Promise.allSettled([
        coachService.buildUserContext(),
        coachService.listConversations(),
      ]);

      if (ctxResult.status === "fulfilled") {
        setContext(ctxResult.value.context);
        setContextSummary(ctxResult.value.summaryItems);
        contextLoadedAtRef.current = Date.now();
      }

      if (convResult.status === "fulfilled") {
        setConversations(convResult.value);
      } else {
        setHistoryWarning(
          "Apply supabase/migrations/0007_ai_coach.sql to save private conversation history across sessions.",
        );
      }
    } finally {
      setLoadingInit(false);
    }
  }, [isLive]);

  const handleRefreshContext = useCallback(async () => {
    if (!isLive || refreshingContext) return;
    setRefreshingContext(true);
    try {
      const fresh = await coachService.buildUserContext({ forceRefresh: true });
      setContext(fresh.context);
      setContextSummary(fresh.summaryItems);
      contextLoadedAtRef.current = Date.now();
    } catch {
      // Keep previously loaded context if refresh fails
    } finally {
      setRefreshingContext(false);
    }
  }, [isLive, refreshingContext]);

  useEffect(() => {
    void loadInitialState();
  }, [loadInitialState]);

  const handleSelectConversation = async (convId: string) => {
    if (convId === activeConversationId) return;
    setError(null);
    setActiveConversationId(convId);
    setLoadingThread(true);
    try {
      const rows = await coachService.loadMessages(convId);
      setMessages(rows.map(mapRowToDisplay));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load conversation messages.",
      );
    } finally {
      setLoadingThread(false);
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setError(null);
  };

  const handleDeleteConversation = async (convId: string) => {
    setError(null);
    try {
      await coachService.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversationId === convId) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete conversation.",
      );
    }
  };

  const submitQuestion = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned || sending) return;
    if (cleaned.length > 1200) {
      setError("Keep questions under 1,200 characters.");
      return;
    }

    setError(null);
    setPrompt("");

    const priorHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const optimisticUser: DisplayMessage = {
      id: `local-user-${Date.now()}`,
      role: "user",
      content: cleaned,
      category: null,
      safetyFlag: false,
      professionalReferral: null,
      actionableTips: [],
      usedContext: [],
      createdAt: new Date().toISOString(),
    };
    const streamingMsgId = `local-ai-${Date.now()}`;
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      let currentConvId = activeConversationId;
      let canPersist = isLive && !historyWarning;

      // Only fetch records when missing or stale (> 5 min) instead of every message
      let requestContext = context;
      const contextIsStale =
        isLive &&
        (!requestContext ||
          Date.now() - contextLoadedAtRef.current > 5 * 60 * 1000);

      if (contextIsStale) {
        setSendPhase("checking");
        try {
          const fresh = await coachService.buildUserContext();
          requestContext = fresh.context;
          setContext(fresh.context);
          setContextSummary(fresh.summaryItems);
          contextLoadedAtRef.current = Date.now();
        } catch {
          // Keep previously loaded user context
        }
      }

      // Immediately switch to writing phase once the chat call begins
      setSendPhase("writing");

      // Create/save user thread in parallel without blocking the AI stream
      const persistUserPromise = (async () => {
        if (!canPersist) return null;
        let convId = currentConvId;
        if (!convId) {
          try {
            const created = await coachService.createConversation(
              deriveConversationTitle(cleaned),
            );
            convId = created.id;
            currentConvId = created.id;
            setActiveConversationId(created.id);
            setConversations((prev) => [created, ...prev]);
          } catch {
            canPersist = false;
            setHistoryWarning(
              "Conversation history could not be saved. Apply migration 0007_ai_coach.sql to persist chats.",
            );
            return null;
          }
        }
        if (convId) {
          void coachService
            .appendMessage({
              conversation_id: convId,
              role: "user",
              content: cleaned,
            })
            .catch(() => {
              // Non-blocking history persistence warning
            });
        }
        return convId;
      })();

      let streamedText = "";
      let bubbleCreated = false;

      const aiResponse = await coachService.sendMessageStream(
        {
          message: cleaned,
          history: priorHistory,
          context: requestContext,
        },
        {
          onDelta: (chunk) => {
            streamedText += chunk;
            if (!bubbleCreated) {
              bubbleCreated = true;
              setSendPhase("streaming");
              setMessages((prev) => [
                ...prev,
                {
                  id: streamingMsgId,
                  role: "assistant",
                  content: streamedText,
                  category: null,
                  safetyFlag: false,
                  professionalReferral: null,
                  actionableTips: [],
                  usedContext: [],
                  createdAt: new Date().toISOString(),
                },
              ]);
            } else {
              const snapshot = streamedText;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamingMsgId ? { ...m, content: snapshot } : m,
                ),
              );
            }
          },
        },
      );

      const finalAssistantMsg: DisplayMessage = {
        id: streamingMsgId,
        role: "assistant",
        content: aiResponse.reply,
        category: aiResponse.category,
        safetyFlag: aiResponse.safetyFlag,
        professionalReferral: aiResponse.professionalReferral ?? null,
        actionableTips: aiResponse.actionableTips,
        usedContext: aiResponse.usedContext,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) =>
        bubbleCreated
          ? prev.map((m) => (m.id === streamingMsgId ? finalAssistantMsg : m))
          : [...prev, finalAssistantMsg],
      );

      const resolvedConvId = await persistUserPromise;
      if (canPersist && resolvedConvId) {
        void coachService
          .appendMessage({
            conversation_id: resolvedConvId,
            role: "assistant",
            content: aiResponse.reply,
            category: aiResponse.category,
            safety_flag: aiResponse.safetyFlag,
            professional_referral: aiResponse.professionalReferral ?? null,
            actionable_tips: aiResponse.actionableTips,
            used_context: aiResponse.usedContext,
          })
          .then(() => {
            setConversations((prev) => {
              const target = prev.find((c) => c.id === resolvedConvId);
              if (!target) return prev;
              return [
                { ...target, updated_at: new Date().toISOString() },
                ...prev.filter((c) => c.id !== resolvedConvId),
              ];
            });
          })
          .catch(() => {
            // Ignore non-fatal save error since response is already displayed
          });
      }
    } catch (err) {
      setMessages((prev) =>
        prev.filter((m) => m.id !== optimisticUser.id && m.id !== streamingMsgId),
      );
      setPrompt(cleaned);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to get a response right now. Please try again.",
      );
    } finally {
      setSendPhase("idle");
    }
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitQuestion(prompt);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitQuestion(prompt);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Personal Companion
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-foreground md:text-4xl">
            AI Fitness Coach
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Context-aware guidance for nutrition, food swaps, workout
            adjustments, and honest progress reviews.
          </p>
        </div>

        <Button variant="outline" onClick={handleNewChat} disabled={sending}>
          <MessageSquarePlus />
          New chat
        </Button>
      </div>

      {!isLive && (
        <PreviewNotice description="Preview mode: messages call the server-side Gemini endpoint without private account context, and chat history stays in this tab only. Sign in with Supabase connected for personalized context and saved threads." />
      )}

      {historyWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-3 text-xs text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" strokeWidth={1.75} />
          <span>{historyWarning}</span>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
        <p>
          <span className="font-semibold text-foreground">Safety &amp; scope:</span>{" "}
          FILI&apos;s AI Coach offers general fitness and nutrition guidance grounded
          solely in your saved records. It does not diagnose diseases, prescribe
          treatments, or invent progress metrics. Stop exercising if you feel pain
          and consult a qualified professional for medical concerns.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar: History + Context */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Conversations</CardTitle>
              <CardDescription>
                {isLive
                  ? "Private threads scoped exclusively to your account."
                  : "Sign in to save conversation history."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingInit ? (
                <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading history...
                </div>
              ) : !isLive || conversations.length === 0 ? (
                <p className="py-3 text-xs text-muted-foreground">
                  {isLive
                    ? "No saved chats yet. Ask a question to start a conversation."
                    : "Your current chat is kept in local tab memory."}
                </p>
              ) : (
                <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      className={cn(
                        "group flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors",
                        activeConversationId === conv.id
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-transparent hover:bg-muted text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => void handleSelectConversation(conv.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate font-medium text-foreground">
                          {conv.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] tabular-nums opacity-75">
                          {conv.updated_at.slice(0, 10)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete conversation ${conv.title}`}
                        onClick={() => void handleDeleteConversation(conv.id)}
                        className="rounded p-1 text-muted-foreground opacity-70 transition-opacity hover:text-destructive group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {isLive && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Permitted context</CardTitle>
                    <CardDescription>
                      Cached locally for fast replies. Only your saved records are shared.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => void handleRefreshContext()}
                    disabled={refreshingContext || loadingInit}
                    title="Refresh saved context"
                    aria-label="Refresh saved context"
                  >
                    <RefreshCw
                      className={cn(
                        "h-3.5 w-3.5",
                        refreshingContext && "animate-spin",
                      )}
                      strokeWidth={1.75}
                    />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {contextSummary.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start gap-2.5 border-b border-border/60 pb-2 last:border-0 last:pb-0"
                  >
                    {item.available ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{item.label}</p>
                      <p className="truncate text-muted-foreground capitalize">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Main Chat Area */}
        <Card className="flex min-h-[620px] flex-col overflow-hidden bg-background/40 lg:col-span-8">
          <CardHeader className="border-b border-border bg-card/80 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/14 text-primary">
                <Bot className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div>
                <CardTitle className="text-base font-extrabold tracking-tight">
                  Personal Fitness Companion
                </CardTitle>
                <CardDescription className="text-xs">
                  Ask about protein targets, post-workout meals, substitutions, or
                  schedule changes.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              {loadingThread ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  Loading conversation...
                </div>
              ) : messages.length === 0 ? (
                <div className="space-y-6 py-6">
                  <div className="space-y-1.5 text-center">
                    <p className="font-display text-lg font-extrabold tracking-tight text-foreground">
                      What would you like help with today?
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Pick a common question below or type your own in the bar below.
                    </p>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {SUGGESTED_PROMPTS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        disabled={sending}
                        onClick={() => void submitQuestion(item)}
                        className="rounded-2xl border border-border bg-card px-4 py-3 text-left text-xs font-medium leading-relaxed text-foreground transition-all duration-150 hover:border-primary/40 hover:bg-primary/5 cursor-pointer disabled:opacity-60"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) =>
                  msg.role === "user" ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-sm font-medium leading-relaxed text-primary-foreground shadow-sm sm:max-w-xl">
                        <p className="whitespace-pre-line">{msg.content}</p>
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="flex items-start gap-3">
                      <span className="mt-1 hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/14 text-primary sm:flex">
                        <Bot className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <div className="max-w-[92%] flex-1 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3.5 text-sm leading-relaxed text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none sm:max-w-2xl">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                            FILI Coach
                            {msg.category
                              ? ` · ${CATEGORY_LABELS[msg.category]}`
                              : ""}
                          </span>
                        </div>

                        <p className="whitespace-pre-line text-foreground/95">
                          {msg.content}
                        </p>

                        {msg.safetyFlag && msg.professionalReferral && (
                          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3 text-xs leading-relaxed text-foreground">
                            <ShieldAlert
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]"
                              strokeWidth={1.75}
                            />
                            <p>{msg.professionalReferral}</p>
                          </div>
                        )}

                        {msg.actionableTips.length > 0 && (
                          <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs text-foreground/90">
                            {msg.actionableTips.map((tip) => (
                              <li key={tip} className="flex items-start gap-2">
                                <CheckCircle2
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary"
                                  strokeWidth={1.75}
                                />
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {msg.usedContext.length > 0 && (
                          <p className="mt-3 text-[11px] text-muted-foreground">
                            Based on your saved: {msg.usedContext.join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                  ),
                )
              )}

              {(sendPhase === "checking" || sendPhase === "writing") && (
                <div className="flex items-center gap-3">
                  <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/14 text-primary sm:flex">
                    <Bot className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    {sendPhase === "checking"
                      ? "Checking your records..."
                      : "Writing your reply..."}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {error && (
              <div
                role="alert"
                className="mx-5 mb-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Pinned Frosted-Glass Input Bar */}
            <form
              onSubmit={handleFormSubmit}
              className="fili-glass sticky bottom-0 space-y-3 border-t border-border bg-card/85 p-4"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={sending}
                    onClick={() => void submitQuestion(chip.prompt)}
                    className="whitespace-nowrap rounded-full border border-border bg-muted/60 px-3 py-1 text-[11px] font-semibold text-foreground/90 transition-all duration-150 hover:border-primary/40 hover:bg-primary/10 hover:text-primary cursor-pointer disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="flex items-end gap-2.5">
                <Textarea
                  rows={2}
                  value={prompt}
                  maxLength={1200}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about protein, food swaps, missed workouts, or progress..."
                  aria-label="Message for AI Fitness Coach"
                  disabled={sending}
                  className="min-h-[54px] flex-1 resize-none rounded-2xl bg-background/80"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={sending || !prompt.trim()}
                  aria-label="Send message"
                  className="h-11 w-11 shrink-0 rounded-2xl"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="tabular-nums">{prompt.length} / 1200</span>
                <span>Enter to send · Shift+Enter for new line</span>
              </div>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
