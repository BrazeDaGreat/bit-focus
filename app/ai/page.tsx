"use client";

/**
 * AI Chat
 *
 * Two panes: conversation history on the left, the thread on the right.
 *
 * The model can reach your data two ways. **Tools** let it ask for what it needs
 * mid-answer — totals, sessions, projects — which keeps prompts small and stops
 * it inventing numbers. **Context** attaches chosen blocks up front, per chat,
 * with the token cost shown before you send. Anything that writes (starting the
 * timer, creating an issue, sending a webhook) is proposed as a card you approve
 * or dismiss; nothing changes on its own.
 *
 * Every tool runs in this browser. Keys and endpoint live in IndexedDB and are
 * sent to the API route per request, never stored server-side.
 */

import { useState, useEffect, useCallback, type JSX } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Plus, Settings, MessageSquare } from "lucide-react";
import { useAIChat } from "@/hooks/useAIChat";
import { useFocus } from "@/hooks/useFocus";
import { useConfig } from "@/hooks/useConfig";
import { useRewards } from "@/hooks/useRewards";
import { useRewardSettings } from "@/hooks/useRewardSettings";
import { goalOf, priceOf, summarizeLedger } from "@/lib/rewards";
import { useTasks } from "@/hooks/useTasks";
import { useProjects } from "@/hooks/useProjects";
import { useTag } from "@/hooks/useTag";
import { usePomoStatus } from "@/hooks/PomoContext";
import { DEFAULT_BASE_URL, isLocalEndpoint } from "@/lib/ai-models";
import type { ContextInput } from "@/lib/ai-context";
import type { AIChat } from "@/lib/db";
import type { UIMessage as Message } from "ai";
import { toast } from "sonner";
import { History } from "@/components/ai/ChatHistory";
import { EmptyThread, EmptyThreadSkeleton, ThreadSkeleton } from "@/components/ai/ChatStates";
import LoadError from "@/components/LoadError";
import { saveFailed } from "@/lib/save-error";

// Neither is on screen at first paint.
const loadThread = () => import("@/components/ai/ChatThread");
const loadSettings = () => import("@/components/ai/AISettingsDialog");
const Thread = dynamic(() => loadThread().then((m) => m.Thread), { ssr: false, loading: () => <ThreadSkeleton /> });
const SettingsDialog = dynamic(() => loadSettings().then((m) => m.SettingsDialog), { ssr: false });

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AIPage(): JSX.Element {
  const chats = useAIChat((s) => s.chats);
  const aiConfig = useAIChat((s) => s.aiConfig);
  const models = useAIChat((s) => s.models);
  const loading = useAIChat((s) => s.loading);
  const chatsFailed = useAIChat((s) => !!s.loadError && !s.chats.length);
  const configError = useAIChat((s) => s.configError);
  const focusSessions = useFocus((s) => s.focusSessions);
  const name = useConfig((s) => s.name);
  const dob = useConfig((s) => s.dob);
  const rewardsItems = useRewards((s) => s.items);
  const rewardsLedger = useRewards((s) => s.ledger);
  const rewardDiscount = useRewards((s) => s.getTotalDiscount());
  const rate = useRewardSettings((s) => s.rate);
  const tagRates = useRewardSettings((s) => s.tagRates);
  const debtCap = useRewardSettings((s) => s.debtCap);
  const projects = useProjects((s) => s.projects);
  const tasks = useTasks((s) => s.tasks);
  const activeTag = useTag((s) => s.tag);
  const { getTimer } = usePomoStatus();

  const [activeChat, setActiveChat] = useState<AIChat | null>(null);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  /** The chat whose messages could not be read. */
  const [failedChat, setFailedChat] = useState<AIChat | null>(null);
  const [modelId, setModelId] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Mounted on first open and kept, so it can animate closed.
  const [settingsUsed, setSettingsUsed] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  useEffect(() => {
    const ai = useAIChat.getState();
    ai.restoreCachedModels();
    void ai.ensureLoaded();
    // The store keeps the failure in `configError`, which is shown below.
    void ai.loadAIConfig().catch(() => undefined);
    void useFocus.getState().ensureLoaded();
    void useConfig.getState().loadConfig();
    void useRewards.getState().ensureLoaded();
    void useProjects.getState().ensureLoaded();
    void useTasks.getState().ensureLoaded();
    // Fetch after first paint, so opening a chat does not wait.
    void loadThread();
    void loadSettings();
  }, []);

  useEffect(() => {
    setModelId(aiConfig?.defaultModelId || "");
  }, [aiConfig?.defaultModelId]);

  const baseUrl = aiConfig?.baseUrl || DEFAULT_BASE_URL;
  const apiKey =
    aiConfig?.apiKey || aiConfig?.groqApiKey || aiConfig?.googleApiKey || "";
  const configured = Boolean(modelId.trim() && baseUrl && (apiKey || isLocalEndpoint(baseUrl)));

  /** Built when a message is sent or previewed, so the clock is read only then. */
  const getContextInput = useCallback((): ContextInput => {
    const now = new Date();
    const goal = goalOf(rewardsItems);
    const timer = getTimer();
    return {
      name,
      dob,
      rewards: {
        summary: summarizeLedger(rewardsLedger, now), rate, tagRates, debtCap,
        goal: goal ? { title: goal.title, price: priceOf(goal, rewardsLedger, rewardDiscount, now).final } : undefined,
      },
      focusSessions,
      projects,
      tasks,
      timer: {
        mode: timer.mode,
        phase: timer.phase,
        isRunning: timer.isRunning,
        elapsedSeconds: timer.elapsedSeconds,
        currentTag: timer.task?.tag || activeTag || "",
      },
    };
  }, [
    name,
    dob,
    rewardsItems, rewardsLedger, rate, tagRates, debtCap, rewardDiscount,
    focusSessions,
    projects,
    tasks,
    getTimer,
    activeTag,
  ]);

  const openSettings = useCallback(() => {
    setHistoryOpen(false);
    setSettingsUsed(true);
    setSettingsOpen(true);
  }, []);

  const openChat = useCallback(
    async (chat: AIChat) => {
      setLoadingMessages(true);
      try {
        const msgs = await useAIChat.getState().loadMessages(chat.id);
        setActiveMessages(msgs);
        setActiveChat(chat);
        setFailedChat(null);
        setModelId(chat.modelId || useAIChat.getState().aiConfig?.defaultModelId || "");
      } catch (error) {
        console.error("Failed to load chat:", error);
        setFailedChat(chat);
      } finally {
        setLoadingMessages(false);
        setHistoryOpen(false);
      }
    },
    []
  );

  const startChat = useCallback(async function start(): Promise<void> {
    try {
      const chat = await useAIChat.getState().createChat(modelId);
      setActiveMessages([]);
      setActiveChat(chat);
      setFailedChat(null);
      setHistoryOpen(false);
    } catch (error) {
      saveFailed("the new chat", error, () => void start());
    }
  }, [modelId]);

  const removeChat = useCallback(async function remove(chatId: string): Promise<void> {
    try {
      await useAIChat.getState().deleteChat(chatId);
    } catch (error) {
      saveFailed("the change", error, () => void remove(chatId));
      return;
    }
    setActiveChat((current) => (current?.id === chatId ? null : current));
    setFailedChat((current) => (current?.id === chatId ? null : current));
    toast.success("Chat deleted");
  }, []);

  const togglePin = useCallback(function pin(chatId: string): void {
    void useAIChat.getState().toggleChatPinned(chatId)
      .catch((error) => saveFailed("the change", error, () => pin(chatId)));
  }, []);

  const renameChat = useCallback(function rename(chatId: string, title: string): void {
    void useAIChat.getState().updateChatTitle(chatId, title)
      .catch((error) => saveFailed("the chat name", error, () => rename(chatId, title)));
  }, []);

  const saveContext = useCallback(function save(chatId: string, sources: string[]): void {
    void useAIChat.getState().setChatContextSources(chatId, sources)
      .catch((error) => saveFailed("the attached context", error, () => save(chatId, sources)));
  }, []);

  const history = (
    <History
      chats={chats}
      loading={loading}
      activeId={activeChat?.id}
      onSelect={openChat}
      onDelete={removeChat}
      onNew={startChat}
      onTogglePin={togglePin}
      onRename={renameChat}
      onOpenSettings={openSettings}
      failed={chatsFailed}
    />
  );

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      {/* ── History rail ── */}
      <aside className="hidden w-64 shrink-0 border-r bg-sidebar/40 lg:flex lg:flex-col">
        {history}
      </aside>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" className="w-[min(20rem,88vw)] gap-0 bg-sidebar p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Conversations</SheetTitle>
            <SheetDescription>Your saved AI chats</SheetDescription>
          </SheetHeader>
          {history}
        </SheetContent>
      </Sheet>

      {/* ── Thread ── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-1 border-b px-2 lg:hidden">
          <Button
            variant="ghost"
            className="h-9 min-w-0 flex-1 justify-start gap-2 rounded-lg px-2"
            onClick={() => setHistoryOpen(true)}
          >
            <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate text-xs font-medium">
              {activeChat?.title ?? "Conversations"}
            </span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-lg"
            onClick={startChat}
            aria-label="New chat"
          >
            <Plus className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-lg"
            onClick={openSettings}
            aria-label="AI settings"
          >
            <Settings className="size-4" />
          </Button>
        </div>

        {failedChat ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <LoadError className="w-full max-w-md" what="this chat" retry={() => openChat(failedChat)} />
          </div>
        ) : !activeChat ? (
          aiConfig ? (
            <EmptyThread
              configured={configured}
              onNew={startChat}
              onOpenSettings={openSettings}
            />
          ) : configError ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <LoadError className="w-full max-w-md" what="your AI settings" retry={() => useAIChat.getState().loadAIConfig()} />
            </div>
          ) : (
            <EmptyThreadSkeleton />
          )
        ) : loadingMessages ? (
          <ThreadSkeleton />
        ) : (
          <Thread
            key={activeChat.id}
            chat={activeChat}
            initialMessages={activeMessages}
            modelId={modelId}
            onModelChange={setModelId}
            models={models}
            baseUrl={baseUrl}
            apiKey={apiKey}
            configured={configured}
            customPrompt={aiConfig?.customPrompt || ""}
            getContextInput={getContextInput}
            onBranch={openChat}
            onSaveContext={saveContext}
            onOpenSettings={openSettings}
          />
        )}
      </div>

      {settingsUsed && (
        <SettingsDialog
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          getContextInput={getContextInput}
        />
      )}
    </div>
  );
}
