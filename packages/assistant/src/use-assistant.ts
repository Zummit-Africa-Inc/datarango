"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { ApiError, useApi, useOrgScope, uuidv7 } from "@datarango/api";
import {
  useChatbotContext,
  type ChatbotAction,
  type ChatbotActivity,
  type ChatbotApp,
  type ChatbotOff,
} from "@datarango/ui";

import {
  CHANGED,
  ask,
  createSession,
  isPersonal,
  readSession,
  runAction,
  safePath,
  sessionsPath,
  type Session,
  type Turn,
} from "./api";
import { UnreadableFileError, fitNotebook, readFiles } from "./attachments";

const SESSIONS = ["assistant-sessions"];
const PERSONAL = ["ai-personal"];
const SETTINGS = ["ai-settings"];
const USAGE = ["assistant-usage"];

const AI_OFF = new Set(["providers.ai_off", "providers.ai_off_personal"]);

const errorKey = (code: string, status = 0) => {
  if (code === "providers.quota_exceeded") return "errors.quota";
  if (code === "providers.monthly_quota_exceeded") return "errors.monthly";
  if (code === "assistant.message_too_long") return "errors.tooLong";
  if (status === 429) return "errors.busy";
  if (code === "assistant.provider_unavailable" || code.startsWith("providers."))
    return "errors.unavailable";
  return "errors.failed";
};

const now = () => new Date().toISOString();

/** Everything the chatbot shows and does, from the gateway. */
export const useAssistant = (app: ChatbotApp, canManageOrgAi: boolean) => {
  const t = useTranslations("chatbot");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const queries = useQueryClient();
  const activeOrg = useOrgScope();

  const staff = app === "admin";
  const personal = isPersonal(app);
  const org = staff || personal ? null : activeOrg;

  const [opened, setOpened] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [activity, setActivity] = useState<ChatbotActivity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refusedOff, setRefusedOff] = useState(false);
  /** The request on screen; anything older that still reports back is ignored. */
  const current = useRef<AbortController | null>(null);
  const last = useRef<{ text: string; files: File[] } | null>(null);

  // ── What the server knows ──
  const sessions = useApi.query<{ sessions: Session[] }>([...SESSIONS, app], sessionsPath(app), {
    enabled: opened,
    params: staff ? undefined : { surface: "chatbot" },
    personal,
  });
  const mine = useApi.query<{ aiEnabled: boolean }>(PERSONAL, "/ai/providers/personal", {
    enabled: opened && !staff && !org,
    personal,
  });
  const ours = useApi.query<{ settings: { aiEnabled: boolean } }>(
    SETTINGS,
    "/ai/providers/settings",
    { enabled: opened && !!org && canManageOrgAi },
  );
  const usage = useApi.query<{ usage: { tokensUsed: number; dailyLimit: number | null } }>(
    USAGE,
    "/ai/providers/usage",
    {
      enabled: opened && !staff && !org && mine.data?.aiEnabled === true,
      params: { feature: "chatbot" },
      personal,
    },
  );
  const enable = useApi.mutation<{ enabled: boolean }, unknown>(
    org ? "/ai/providers/settings/enabled" : "/ai/providers/personal",
    {
      method: "PUT",
      invalidates: [PERSONAL, SETTINGS, USAGE],
      personal,
      onSuccess: () => setRefusedOff(false),
    },
  );
  const remove = useApi.mutation<{ id: string }, unknown>((v) => `${sessionsPath(app)}/${v.id}`, {
    method: "DELETE",
    invalidates: [SESSIONS],
    personal,
  });
  const pin = useApi.mutation<{ id: string; pinned: boolean }, unknown>(
    (v) => `${sessionsPath(app)}/${v.id}/pin`,
    { method: "PUT", invalidates: [SESSIONS], personal },
  );

  const isOff =
    refusedOff || (org ? ours.data?.settings.aiEnabled === false : mine.data?.aiEnabled === false);
  const off: ChatbotOff | null = isOff
    ? {
        reason: org ? "org" : "personal",
        onEnable: !org || canManageOrgAi ? () => enable.mutate({ enabled: true }) : undefined,
        enabling: enable.isPending,
      }
    : null;

  // ── The open chat ──
  const clear = useCallback(() => {
    current.current?.abort();
    current.current = null;
    last.current = null;
    setAnswering(false);
    setActivity(null);
    setError(null);
    setLoading(false);
    setTurns([]);
    setChatId(null);
  }, []);

  // Chats belong to the person or to one organization, so switching closes the open one.
  useEffect(() => {
    setRefusedOff(false);
    clear();
    return () => current.current?.abort();
  }, [org, clear]);

  const openChat = async (id: string) => {
    if (id === chatId && answering) return;
    clear();
    const mineNow = new AbortController();
    current.current = mineNow;
    setChatId(id);
    setLoading(true);
    try {
      const messages = await readSession(app, id, mineNow.signal);
      if (current.current === mineNow) setTurns(messages);
    } catch {
      if (current.current === mineNow) setError(t("errors.failed"));
    } finally {
      if (current.current === mineNow) setLoading(false);
    }
  };

  const send = async (text: string, files: File[], openChatId: string | null) => {
    const request = new AbortController();
    current.current?.abort();
    current.current = request;
    last.current = { text, files };
    const live = () => current.current === request;
    const answerId = uuidv7();
    const change = (update: (turn: Turn) => Turn) => {
      if (live())
        setTurns((all) => all.map((turn) => (turn.id === answerId ? update(turn) : turn)));
    };

    setError(null);
    setAnswering(true);
    setTurns((all) => [
      ...all,
      {
        id: uuidv7(),
        role: "user",
        content: text,
        status: "complete",
        createdAt: now(),
        files: files.map((file) => file.name),
      },
      { id: answerId, role: "assistant", content: "", status: "streaming", createdAt: now() },
    ]);

    const fail = (message: string) => {
      change((turn) => ({ ...turn, status: "failed" }));
      setError(message);
    };

    try {
      const sent = await readFiles(files);
      let id = openChatId;
      if (!id) {
        id = (await createSession(app)).id;
        if (!live()) return;
        setChatId(id);
      }
      const notebook = useChatbotContext.getState().readNotebook?.() ?? null;
      const ending = await ask(
        app,
        id,
        {
          content: text,
          page: { app, path: pathname },
          notebook: notebook && { ...notebook, code: fitNotebook(notebook.code) },
          files: sent,
          language: locale,
        },
        {
          onText: (piece) => {
            if (live()) setActivity(null);
            change((turn) => ({ ...turn, content: turn.content + piece }));
          },
          onActivity: (next) => live() && setActivity(next),
          onAction: (action) =>
            change((turn) => ({ ...turn, actions: [...(turn.actions ?? []), action] })),
        },
        request.signal,
      );
      if (!live()) return;
      if (ending.status === "error") fail(t(errorKey(ending.code)));
      else change((turn) => ({ ...turn, status: ending.status as Turn["status"] }));
    } catch (failure) {
      if (!live() || request.signal.aborted) return;
      if (failure instanceof ApiError && AI_OFF.has(failure.code)) setRefusedOff(true);
      if (failure instanceof UnreadableFileError)
        fail(t("files.unreadable", { name: failure.fileName }));
      else if (failure instanceof ApiError) fail(t(errorKey(failure.code, failure.status)));
      else fail(t("errors.failed"));
    } finally {
      if (live()) {
        setAnswering(false);
        setActivity(null);
      }
      void queries.invalidateQueries({ queryKey: SESSIONS });
      void queries.invalidateQueries({ queryKey: USAGE });
    }
  };

  const stop = () => {
    // The service still finishes and saves the answer; only this view of it ends.
    current.current?.abort();
    current.current = null;
    setAnswering(false);
    setActivity(null);
    setTurns((all) =>
      all.map((turn) => (turn.status === "streaming" ? { ...turn, status: "stopped" } : turn)),
    );
  };

  const retry = () => {
    if (!last.current) return;
    // The question is asked again, so its first copy and the failed answer go.
    setTurns((all) => all.slice(0, -2));
    void send(last.current.text, last.current.files, chatId);
  };

  const act = async (messageId: string, action: ChatbotAction) => {
    if (action.kind === "open_page") {
      const path = safePath(action.target);
      if (path) router.push(path);
      return;
    }
    const mark = (state: ChatbotAction["state"]) =>
      setTurns((all) =>
        all.map((turn) =>
          turn.id === messageId
            ? {
                ...turn,
                actions: turn.actions?.map((a) => (a.id === action.id ? { ...a, state } : a)),
              }
            : turn,
        ),
      );
    mark("running");
    try {
      await runAction(action.kind, action.target ?? "");
      mark("done");
      for (const key of CHANGED[action.kind]) void queries.invalidateQueries({ queryKey: [key] });
    } catch {
      mark("failed");
    }
  };

  const limit = usage.data?.usage.dailyLimit;
  return {
    // A chat whose first question was refused never got a title; it isn't worth listing.
    chats: (sessions.data?.sessions ?? []).filter((s) => s.title),
    chatsLoading: sessions.isLoading,
    chatId,
    messages: turns,
    messagesLoading: loading,
    answering,
    activity,
    error,
    off,
    usage: usage.data && limit ? { used: usage.data.usage.tokensUsed, limit } : null,
    onOpen: () => setOpened(true),
    onSend: (text: string, files: File[], fresh = false) =>
      void send(text, files, fresh ? null : chatId),
    onStop: stop,
    onRetry: last.current && !answering ? retry : undefined,
    onNewChat: clear,
    onOpenChat: (id: string) => void openChat(id),
    onDeleteChat: (id: string) => {
      if (id === chatId) clear();
      remove.mutate({ id });
    },
    onPinChat: (id: string, pinned: boolean) => pin.mutate({ id, pinned }),
    onAction: (messageId: string, action: ChatbotAction) => void act(messageId, action),
  };
};
