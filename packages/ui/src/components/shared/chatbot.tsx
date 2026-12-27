"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  CircleQuestionMark,
  Copy,
  FileText,
  History,
  Home,
  Keyboard,
  MessageCircle,
  MessageSquareText,
  Mic,
  Paperclip,
  Pin,
  PinOff,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { ChatbotRibbons, ChatbotSwirl } from "./chatbot-art";
import { useSpeech } from "../../hooks/use-speech";
import { useTyped } from "../../hooks/use-typed";
import { tidyFormulas } from "../../lib/formulas";
import { Button } from "../ui/button";
import { Markdown } from "./markdown";
import { Logo } from "./logo";
import { cn } from "../../lib/utils";
import {
  CHATBOT_FILE_TYPES,
  CHATBOT_MAX_FILE_BYTES,
  CHATBOT_MAX_FILES,
  CHATBOT_MAX_TEXT,
  chatbotTopic,
  type ChatbotApp,
} from "../../config/chatbot";

/** Something the assistant suggests doing. It happens only when the person presses it. */
export interface ChatbotAction {
  id: string;
  kind: "enroll_course" | "favorite_course" | "join_competition" | "open_page";
  /** What it acts on: a course, competition or page name. */
  title: string;
  /** The id or page it acts on. Only the caller uses it. */
  target?: string;
  state?: "idle" | "running" | "done" | "failed";
}

export interface ChatbotMessageData {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "streaming" | "complete" | "refused" | "failed" | "stopped";
  createdAt: string;
  /** Names of the files sent with it. */
  files?: string[];
  actions?: ChatbotAction[];
}

export interface ChatbotChat {
  id: string;
  title: string | null;
  updatedAt: string;
  pinned: boolean;
}

/** AI is opt-in. While it's off the chatbot explains that instead of taking questions. */
export interface ChatbotOff {
  reason: "personal" | "org";
  /** Absent when this person can't turn it on themselves. */
  onEnable?: () => void;
  enabling?: boolean;
}

export type ChatbotActivity = "learning" | "practice" | "arena" | "rewards" | "org" | "platform";

export interface ChatbotProps {
  app: ChatbotApp;
  chats: ChatbotChat[];
  chatsLoading?: boolean;
  /** The open chat, or null for one not started yet. */
  chatId: string | null;
  messages: ChatbotMessageData[];
  messagesLoading?: boolean;
  answering: boolean;
  /** What the assistant is looking up right now. */
  activity?: ChatbotActivity | null;
  /** Why the last question wasn't answered, already in the person's language. */
  error?: string | null;
  off?: ChatbotOff | null;
  usage?: { used: number; limit: number } | null;
  /** The open notebook's name, when its code goes along with questions. */
  notebook?: string | null;
  /** `fresh` when it starts a new chat, whatever chat was open until now. */
  onSend: (text: string, files: File[], fresh?: boolean) => void;
  onStop: () => void;
  onRetry?: () => void;
  onNewChat: () => void;
  onOpenChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onPinChat: (id: string, pinned: boolean) => void;
  onAction: (messageId: string, action: ChatbotAction) => void;
  /** Called the first time it opens, so nothing loads for people who never use it. */
  onOpen?: () => void;
}

const TABS = [
  { value: "home", icon: Home },
  { value: "messages", icon: MessageSquareText },
  { value: "help", icon: CircleQuestionMark },
] as const;

type Tab = (typeof TABS)[number]["value"];
type Screen = Tab | "chat" | "voice";

/** Shades of the primary colour, so an organization's brand colour carries through. */
const SHADES = [
  "bg-primary-soft text-primary-soft-foreground",
  "bg-primary/12 text-primary-soft-foreground",
  "bg-primary/20 text-primary-soft-foreground",
];

const shade = (index: number) => SHADES[index % SHADES.length];

/** A round header button with a tooltip, as every icon-only control here is. */
const IconButton = ({
  label,
  icon: Icon,
  flip,
  className,
  ...props
}: {
  label: string;
  icon: LucideIcon;
  /** Mirror the icon in right-to-left languages (arrows). */
  flip?: boolean;
} & React.ComponentProps<typeof Button>) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        aria-label={label}
        className={cn("rounded-full", className)}
        size="icon-sm"
        variant="outline"
        {...props}
      >
        <Icon className={cn("size-4", flip && "rtl:-scale-x-100")} />
      </Button>
    </TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>
);

/**
 * The floating assistant. Presentation only: it decides which screen shows and
 * what to suggest for the current page; the caller owns chats, answers and
 * actions (`@datarango/assistant` connects it to the gateway).
 */
export const Chatbot = (props: ChatbotProps) => {
  const t = useTranslations("chatbot");
  const locale = useLocale();
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const topic = chatbotTopic(props.app, pathname);
  const suggestions = useMemo(() => [t(`ask.${topic}.a`), t(`ask.${topic}.b`)], [t, topic]);

  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<Screen>("home");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const speech = useSpeech(locale);
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);

  const { onOpen, onSend, onNewChat, onOpenChat, answering, off } = props;

  const show = () => {
    setOpen(true);
    onOpen?.();
  };
  const hide = useCallback(() => {
    speech.stop();
    setScreen((current) => (current === "voice" ? "chat" : current));
    setOpen(false);
    // Focus goes back to where it came from once the launcher is there again.
    window.requestAnimationFrame(() => launcher.current?.focus());
  }, [speech]);

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  const deliver = (question: string, attached: File[], fresh = false) => {
    const trimmed = question.trim();
    if (!trimmed || off) return;
    setText("");
    setFiles([]);
    setScreen("chat");
    onSend(trimmed, attached, fresh);
  };
  // One question at a time in a chat; the text stays in the field until then.
  const send = (question: string, attached: File[] = []) => {
    if (!answering) deliver(question, attached);
  };

  const startChat = (question?: string) => {
    if (answering) props.onStop();
    onNewChat();
    if (question) deliver(question, [], true);
    else setScreen("chat");
  };

  const startVoice = () => {
    speech.start();
    setScreen("voice");
  };

  const transcript = `${speech.spoken}${speech.hearing}`.trim();
  const chatTitle = props.chats.find((c) => c.id === props.chatId)?.title ?? t("untitled");

  if (!open) {
    return (
      <div className="fixed end-4 bottom-4 z-20! print:hidden">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              aria-label={t("open")}
              className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring grid size-11 place-items-center rounded-full shadow-lg transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-95 motion-reduce:transition-none"
              onClick={show}
              ref={launcher}
              type="button"
            >
              <Sparkles className="size-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="left">{t("open")}</TooltipContent>
        </Tooltip>
      </div>
    );
  }

  return (
    <motion.div
      animate={{ opacity: 1, y: 0, scale: 1 }}
      aria-labelledby={titleId}
      className="bg-surface text-foreground sm:border-border fixed inset-0 z-40! flex origin-bottom-right flex-col overflow-hidden outline-none sm:inset-auto sm:end-4 sm:bottom-4 sm:h-[min(34rem,calc(100dvh-2rem))] sm:w-84 sm:rounded-md sm:border sm:shadow-xl print:hidden"
      initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === "Escape") hide();
      }}
      ref={panel}
      role="dialog"
      tabIndex={-1}
      transition={{ duration: 0.2, ease: [0.215, 0.61, 0.355, 1] }}
    >
      {screen === "voice" && <ChatbotRibbons active={speech.listening} />}

      {/* Top bar */}
      <header className="relative flex h-13 shrink-0 items-center gap-1.5 px-3">
        {screen === "chat" || screen === "voice" ? (
          <>
            <IconButton
              flip
              icon={ArrowLeft}
              label={t("back")}
              onClick={() => {
                speech.stop();
                setScreen("home");
              }}
            />
            <h2
              className="min-w-0 flex-1 truncate text-center text-[0.8125rem] font-medium"
              id={titleId}
            >
              {screen === "voice" ? t("tiles.talk") : chatTitle}
            </h2>
          </>
        ) : (
          <>
            <Logo className="h-5" />
            <h2 className="sr-only" id={titleId}>
              {t("name")}
            </h2>
            <span className="flex-1" />
          </>
        )}
        {screen !== "messages" && screen !== "voice" && (
          <IconButton
            icon={History}
            label={t("tabs.messages")}
            onClick={() => setScreen("messages")}
          />
        )}
        <IconButton icon={X} label={t("close")} onClick={hide} />
      </header>

      {screen === "voice" ? (
        <ChatbotVoice
          failure={speech.failure}
          hearing={speech.hearing}
          listening={speech.listening}
          onCancel={() => {
            speech.stop();
            setScreen("home");
          }}
          onKeyboard={() => {
            speech.stop();
            setText(transcript.slice(0, CHATBOT_MAX_TEXT));
            setScreen("chat");
          }}
          onMic={() => {
            if (!speech.listening && !transcript) {
              speech.start();
              return;
            }
            speech.stop();
            if (transcript) send(transcript.slice(0, CHATBOT_MAX_TEXT));
          }}
          spoken={speech.spoken}
        />
      ) : screen === "chat" ? (
        <>
          {off ? (
            <ChatbotOffNotice off={off} />
          ) : (
            <ChatbotMessageList
              activity={props.activity ?? null}
              answering={answering}
              error={props.error ?? null}
              loading={props.messagesLoading ?? false}
              messages={props.messages}
              onAction={(messageId, action) => {
                // On a phone the panel covers the page it is about to open.
                if (action.kind === "open_page" && window.matchMedia("(width < 40rem)").matches)
                  hide();
                props.onAction(messageId, action);
              }}
              onRetry={props.onRetry}
              onSuggestion={send}
              suggestions={suggestions}
            />
          )}
          {!off && (
            <ChatbotInput
              answering={answering}
              files={files}
              notebook={props.notebook ?? null}
              onFileChange={setFiles}
              onSend={() => send(text, files)}
              onStop={props.onStop}
              onTextChange={setText}
              onVoice={speech.supported ? startVoice : undefined}
              text={text}
              usage={props.usage ?? null}
            />
          )}
        </>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
            {screen === "home" &&
              (off ? (
                <ChatbotOffNotice off={off} />
              ) : (
                <ChatHome
                  chats={props.chats}
                  onOpenChat={(id) => {
                    onOpenChat(id);
                    setScreen("chat");
                  }}
                  onStart={startChat}
                  onTalk={
                    speech.supported
                      ? () => {
                          if (answering) props.onStop();
                          onNewChat();
                          startVoice();
                        }
                      : undefined
                  }
                  suggestions={suggestions}
                />
              ))}
            {screen === "messages" && (
              <ChatHistories
                chats={props.chats}
                loading={props.chatsLoading ?? false}
                onDeleteChat={props.onDeleteChat}
                onOpenChat={(id) => {
                  onOpenChat(id);
                  setScreen("chat");
                }}
                onPinChat={props.onPinChat}
              />
            )}
            {screen === "help" && <ChatHelp app={props.app} />}
          </div>

          {/* Bottom: start a chat, then the tabs */}
          <footer className="shrink-0 px-3 pb-2">
            {!off && screen !== "help" && (
              <button
                className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring flex h-11 w-full items-center justify-between rounded-full ps-5 pe-1.5 text-[0.8125rem] font-medium transition-transform focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98]"
                onClick={() => startChat()}
                type="button"
              >
                {t("newChat")}
                <span className="bg-primary-foreground/20 grid size-8 place-items-center rounded-full">
                  <ArrowRight className="size-4 rtl:-scale-x-100" />
                </span>
              </button>
            )}
            <nav aria-label={t("name")} className="mt-2 flex items-center justify-around">
              {TABS.map(({ value, icon: Icon }) => (
                <Tooltip key={value}>
                  <TooltipTrigger asChild>
                    <button
                      aria-current={screen === value ? "page" : undefined}
                      aria-label={t(`tabs.${value}`)}
                      className={cn(
                        "focus-visible:ring-ring grid h-8 w-12 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none",
                        screen === value
                          ? "bg-primary-soft text-primary-soft-foreground"
                          : "text-foreground-muted hover:text-foreground",
                      )}
                      onClick={() => setScreen(value)}
                      type="button"
                    >
                      <Icon className="size-4.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{t(`tabs.${value}`)}</TooltipContent>
                </Tooltip>
              ))}
            </nav>
          </footer>
        </>
      )}
    </motion.div>
  );
};

const Tile = ({
  label,
  icon: Icon,
  className,
  children,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  className?: string;
  children?: ReactNode;
  onClick: () => void;
}) => (
  <button
    className={cn(
      "focus-visible:ring-ring relative flex flex-col justify-between gap-2 overflow-hidden rounded-xl p-3 text-start text-[0.8125rem] transition-transform focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98]",
      className,
    )}
    onClick={onClick}
    type="button"
  >
    {children}
    <Icon className="relative size-4" />
    <span className="relative line-clamp-3 leading-snug">{label}</span>
  </button>
);

const ChatHome = ({
  chats,
  suggestions,
  onTalk,
  onStart,
  onOpenChat,
}: {
  chats: ChatbotChat[];
  suggestions: string[];
  /** Absent where the browser can't turn speech into text. */
  onTalk?: () => void;
  onStart: (question?: string) => void;
  onOpenChat: (id: string) => void;
}) => {
  const t = useTranslations("chatbot");
  const [first = "", second = ""] = suggestions;
  return (
    <div>
      <p className="font-display mt-1 mb-4 text-base font-medium">{t("greeting")}</p>
      <div className="grid h-44 grid-cols-2 grid-rows-2 gap-1.5">
        {onTalk ? (
          <Tile
            className="bg-primary-soft text-primary-soft-foreground row-span-2"
            icon={Mic}
            label={t("tiles.talk")}
            onClick={onTalk}
          >
            <ChatbotSwirl className="absolute inset-0 size-full" />
          </Tile>
        ) : (
          <Tile
            className="bg-primary-soft text-primary-soft-foreground row-span-2"
            icon={MessageCircle}
            label={t("tiles.chat")}
            onClick={() => onStart()}
          >
            <ChatbotSwirl className="absolute inset-0 size-full" />
          </Tile>
        )}
        {/* The two things people on this page most often want. */}
        <Tile
          className="bg-primary/12 text-primary-soft-foreground"
          icon={MessageSquareText}
          label={first}
          onClick={() => onStart(first)}
        />
        <Tile
          className="bg-primary/20 text-primary-soft-foreground"
          icon={Sparkles}
          label={second}
          onClick={() => onStart(second)}
        />
      </div>

      {chats.length > 0 && (
        <section className="mt-5">
          <h3 className="text-foreground-subtle mb-2 px-1 text-[0.6875rem]">{t("recent")}</h3>
          <ul>
            {chats.slice(0, 4).map((chat, index) => (
              <li key={chat.id}>
                <button
                  className="hover:bg-muted focus-visible:ring-ring flex w-full items-center gap-3 rounded-md p-1.5 text-start focus-visible:ring-2 focus-visible:outline-none"
                  onClick={() => onOpenChat(chat.id)}
                  type="button"
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full",
                      shade(index),
                    )}
                  >
                    {chat.pinned ? (
                      <Pin className="size-3.5" />
                    ) : (
                      <MessageCircle className="size-3.5" />
                    )}
                  </span>
                  <span className="line-clamp-2 text-[0.8125rem] leading-snug">
                    {chat.title ?? t("untitled")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const ChatbotMessageList = ({
  messages,
  loading,
  answering,
  activity,
  error,
  suggestions,
  onSuggestion,
  onRetry,
  onAction,
}: {
  messages: ChatbotMessageData[];
  loading: boolean;
  answering: boolean;
  activity: ChatbotActivity | null;
  error: string | null;
  suggestions: string[];
  onSuggestion: (text: string) => void;
  onRetry?: () => void;
  onAction: (messageId: string, action: ChatbotAction) => void;
}) => {
  const t = useTranslations("chatbot");
  const scroller = useRef<HTMLDivElement>(null);
  const lastTop = useRef(0);
  // Follow the answer as it grows, unless the person scrolled up to read.
  const [following, setFollowing] = useState(true);
  const list = useRef<HTMLOListElement>(null);
  /** The answer still being typed out, which can go on after the last of it arrived. */
  const [typing, setTyping] = useState<string | null>(null);
  const onTyping = useCallback((id: string, on: boolean) => {
    setTyping((now) => (on ? id : now === id ? null : now));
  }, []);
  const last = messages[messages.length - 1];

  const toEnd = useCallback(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, []);

  useEffect(() => {
    if (following) toEnd();
  }, [following, toEnd, messages, activity, error, typing]);

  // Typing makes the list taller without new messages.
  const filled = messages.length > 0;
  useEffect(() => {
    if (!following || !list.current) return;
    const observer = new ResizeObserver(() => toEnd());
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [following, toEnd, filled, loading]);

  // A question just asked is always brought into view.
  useEffect(() => {
    if (answering) setFollowing(true);
  }, [answering]);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        aria-busy={answering}
        className="h-full overflow-y-auto overscroll-contain px-3 pb-3"
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          // Only scrolling up lets go: the answer growing also leaves the end behind.
          if (scrollHeight - scrollTop - clientHeight < 48) setFollowing(true);
          else if (scrollTop < lastTop.current) setFollowing(false);
          lastTop.current = scrollTop;
        }}
        ref={scroller}
      >
        {loading ? (
          <p className="text-foreground-muted py-10 text-center text-[0.8125rem]" role="status">
            {t("loading")}
          </p>
        ) : messages.length === 0 && !error ? (
          <p className="font-display mt-10 text-center text-base font-medium">{t("greeting")}</p>
        ) : (
          <ol className="flex flex-col gap-4 pt-1" ref={list}>
            {messages.map((message) => (
              <ChatbotMessage
                activity={message.status === "streaming" ? activity : null}
                key={message.id}
                message={message}
                onAction={(action) => onAction(message.id, action)}
                onTyping={onTyping}
              />
            ))}
          </ol>
        )}
        {error && (
          <div
            className="bg-danger-soft text-danger mt-4 rounded-md px-4 py-3 text-[0.8125rem]"
            role="alert"
          >
            <p>{error}</p>
            {onRetry && !answering && (
              <button
                className="mt-1.5 inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
                onClick={onRetry}
                type="button"
              >
                <RotateCcw className="size-3.5" />
                {t("retry")}
              </button>
            )}
          </div>
        )}
        {!loading &&
          !answering &&
          !typing &&
          (messages.length === 0 || last?.role === "assistant") && (
            <ul className="mt-5 flex flex-wrap justify-end gap-1.5">
              {suggestions.map((suggestion, index) => (
                <li key={suggestion}>
                  <button
                    className={cn(
                      "focus-visible:ring-ring rounded-full px-3 py-1.5 text-start text-[0.6875rem] transition-transform focus-visible:ring-2 focus-visible:outline-none active:scale-[0.98]",
                      shade(index),
                    )}
                    onClick={() => onSuggestion(suggestion)}
                    type="button"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          )}
      </div>
      <AnimatePresence>
        {!following && (
          <motion.div
            animate={{ opacity: 1 }}
            className="absolute inset-x-0 bottom-2 flex justify-center"
            exit={{ opacity: 0 }}
            initial={{ opacity: 0 }}
          >
            <IconButton
              className="shadow-md"
              icon={ArrowDown}
              label={t("latest")}
              onClick={toEnd}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const CopyButton = ({ text }: { text: string }) => {
  const t = useTranslations("chatbot");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton
      className="size-7"
      icon={copied ? Check : Copy}
      label={t(copied ? "copied" : "copy")}
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => undefined,
        );
      }}
      variant="ghost"
    />
  );
};

const ChatbotMessage = ({
  message,
  activity,
  onAction,
  onTyping,
}: {
  message: ChatbotMessageData;
  activity: ChatbotActivity | null;
  onAction: (action: ChatbotAction) => void;
  onTyping: (id: string, typing: boolean) => void;
}) => {
  const t = useTranslations("chatbot");
  const format = useFormatter();
  const { id, status } = message;
  // Stopping an answer, or one breaking off, also stops the typing.
  const content = useMemo(() => tidyFormulas(message.content), [message.content]);
  const { typed, typing } = useTyped(
    content,
    message.role === "assistant" && status === "streaming",
    status === "stopped" || status === "failed",
  );
  const writing = status === "streaming" || typing;
  useEffect(() => {
    onTyping(id, typing);
    return () => onTyping(id, false);
  }, [id, typing, onTyping]);
  const time = format.dateTime(new Date(message.createdAt), { timeStyle: "short" });

  if (message.role === "user") {
    return (
      <li className="flex flex-col items-end gap-1 ps-10">
        <div className="bg-primary/20 text-primary-soft-foreground max-w-full rounded-2xl rounded-ee-none px-3 py-2 text-[0.8125rem]">
          <p className="mb-0.5 font-medium">{t("you")}</p>
          <p className="break-words whitespace-pre-wrap" dir="auto">
            {message.content}
          </p>
          {!!message.files?.length && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {message.files.map((name) => (
                <li
                  className="bg-surface/60 flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem]"
                  key={name}
                >
                  <FileText className="size-3.5 shrink-0" />
                  <span className="truncate">{name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <time className="text-foreground-subtle text-[0.6875rem]" dateTime={message.createdAt}>
          {time}
        </time>
      </li>
    );
  }

  const waiting = status === "streaming" && !typing && (!message.content || activity);
  return (
    <li className="text-[0.8125rem]">
      <div className="mb-1 flex h-7 items-center justify-between">
        <p className="font-medium">{t("name")}</p>
        {message.content && !writing && <CopyButton text={message.content} />}
      </div>
      {/* An answer can be in another language than the app around it. */}
      {typed && (
        <div dir="auto">
          <Markdown className="text-[0.8125rem] [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-[0.8125rem] [&_h4]:text-[0.8125rem] [&_pre]:text-[0.6875rem] [&_table]:text-[0.6875rem]">
            {typed}
          </Markdown>
        </div>
      )}
      {waiting && (
        <p className="text-foreground-muted mt-1 flex items-center gap-2" role="status">
          <span className="bg-primary size-2 rounded-full motion-safe:animate-pulse" />
          {activity ? t(`activity.${activity}`) : t("thinking")}
        </p>
      )}
      {message.status === "refused" && !message.content && <p>{t("refused")}</p>}
      {message.status === "stopped" && (
        <p className="text-foreground-muted mt-1 text-[0.6875rem]">{t("stopped")}</p>
      )}
      {!typing && !!message.actions?.length && (
        <ul className="mt-3 flex flex-col gap-2">
          {message.actions.map((action) => (
            <ChatbotActionCard action={action} key={action.id} onRun={() => onAction(action)} />
          ))}
        </ul>
      )}
      {!writing && (
        <time
          className="text-foreground-subtle mt-1 block text-end text-[0.6875rem]"
          dateTime={message.createdAt}
        >
          {time}
        </time>
      )}
    </li>
  );
};

/** A suggested action. The assistant can't do it: pressing the button does. */
const ChatbotActionCard = ({ action, onRun }: { action: ChatbotAction; onRun: () => void }) => {
  const t = useTranslations("chatbot.action");
  const state = action.state ?? "idle";
  return (
    <li className="border-border flex items-center gap-3 rounded-md border p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{action.title}</p>
        <p
          className={cn(
            "text-[0.6875rem]",
            state === "failed" ? "text-danger" : "text-foreground-muted",
          )}
          role={state === "idle" ? undefined : "status"}
        >
          {state === "done"
            ? t("done")
            : state === "failed"
              ? t("failed")
              : t(`${action.kind}.hint`)}
        </p>
      </div>
      <Button
        disabled={state === "running" || (state === "done" && action.kind !== "open_page")}
        onClick={onRun}
        shape="pill"
        size="sm"
      >
        {state === "done" && action.kind !== "open_page" && <Check />}
        {t(`${action.kind}.label`)}
      </Button>
    </li>
  );
};

const ChatHistories = ({
  chats,
  loading,
  onOpenChat,
  onDeleteChat,
  onPinChat,
}: {
  chats: ChatbotChat[];
  loading: boolean;
  onOpenChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onPinChat: (id: string, pinned: boolean) => void;
}) => {
  const t = useTranslations("chatbot");
  const pinned = chats.filter((chat) => chat.pinned);
  const rest = chats.filter((chat) => !chat.pinned);
  return (
    <div>
      <p className="font-display mt-1 mb-4 text-base font-medium">{t("tabs.messages")}</p>
      {chats.length === 0 && (
        <p className="text-foreground-muted text-[0.8125rem]" role="status">
          {t(loading ? "loading" : "noChats")}
        </p>
      )}
      {[
        { label: t("pinned"), items: pinned },
        { label: t("recent"), items: rest },
      ].map(
        ({ label, items }) =>
          items.length > 0 && (
            <section className="mb-5" key={label}>
              <h3 className="text-foreground-subtle mb-1 px-1 text-[0.6875rem]">{label}</h3>
              <ul>
                {items.map((chat, index) => (
                  <ChatHistory
                    chat={chat}
                    index={index}
                    key={chat.id}
                    onDeleteChat={onDeleteChat}
                    onOpenChat={onOpenChat}
                    onPinChat={onPinChat}
                  />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  );
};

const ChatHistory = ({
  chat,
  index,
  onOpenChat,
  onDeleteChat,
  onPinChat,
}: {
  chat: ChatbotChat;
  index: number;
  onOpenChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onPinChat: (id: string, pinned: boolean) => void;
}) => {
  const t = useTranslations("chatbot");
  const format = useFormatter();
  // Deleting can't be undone, so the row asks once before it goes.
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <li className="bg-danger-soft flex items-center gap-2 rounded-md p-2 ps-3">
        <p className="text-danger min-w-0 flex-1 text-[0.8125rem]">{t("deleteConfirm")}</p>
        <Button autoFocus onClick={() => setConfirming(false)} size="xs" variant="ghost">
          {t("cancel")}
        </Button>
        <Button onClick={() => onDeleteChat(chat.id)} size="xs" variant="danger">
          {t("delete")}
        </Button>
      </li>
    );
  }

  return (
    <li className="hover:bg-muted flex items-center gap-1 rounded-md pe-1">
      <button
        className="focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 rounded-md p-1.5 text-start focus-visible:ring-2 focus-visible:outline-none"
        onClick={() => onOpenChat(chat.id)}
        type="button"
      >
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", shade(index))}>
          <MessageCircle className="size-3.5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[0.8125rem]">{chat.title ?? t("untitled")}</span>
          <span className="text-foreground-subtle block text-[0.6875rem]">
            {format.dateTime(new Date(chat.updatedAt), { dateStyle: "medium" })}
          </span>
        </span>
      </button>
      <IconButton
        icon={chat.pinned ? PinOff : Pin}
        label={t(chat.pinned ? "unpin" : "pin")}
        onClick={() => onPinChat(chat.id, !chat.pinned)}
        variant="ghost"
      />
      <IconButton
        icon={Trash2}
        label={t("delete")}
        onClick={() => setConfirming(true)}
        variant="ghost"
      />
    </li>
  );
};

const ChatbotInput = ({
  files,
  text,
  answering,
  notebook,
  usage,
  onFileChange,
  onTextChange,
  onVoice,
  onSend,
  onStop,
}: {
  files: File[];
  text: string;
  answering: boolean;
  notebook: string | null;
  usage: { used: number; limit: number } | null;
  onFileChange: (files: File[]) => void;
  onTextChange: (text: string) => void;
  /** Absent where the browser can't turn speech into text. */
  onVoice?: () => void;
  onSend: () => void;
  onStop: () => void;
}) => {
  const t = useTranslations("chatbot");
  const format = useFormatter();
  const picker = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => field.current?.focus(), []);

  // Grows with the text up to a few lines, then scrolls.
  useEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 128)}px`;
  }, [text]);

  const pick = (chosen: File[]) => {
    const allowed = chosen.filter((file) =>
      CHATBOT_FILE_TYPES.some((type) => file.name.toLowerCase().endsWith(type)),
    );
    const small = allowed.filter((file) => file.size <= CHATBOT_MAX_FILE_BYTES);
    const next = [...files, ...small];
    setProblem(
      allowed.length < chosen.length
        ? t("files.type")
        : small.length < allowed.length
          ? t("files.size")
          : next.length > CHATBOT_MAX_FILES
            ? t("files.count", { count: CHATBOT_MAX_FILES })
            : null,
    );
    onFileChange(next.slice(0, CHATBOT_MAX_FILES));
  };

  return (
    <div className="shrink-0 px-3 pt-2 pb-2">
      {problem && (
        <p className="text-danger mb-1.5 px-2 text-[0.6875rem]" role="alert">
          {problem}
        </p>
      )}
      {(files.length > 0 || notebook) && (
        <ul className="mb-2 flex flex-wrap gap-1.5">
          {notebook && (
            <li className="bg-primary/12 text-primary-soft-foreground flex max-w-full items-center gap-1.5 rounded-full px-3 py-1 text-[0.6875rem]">
              <FileText className="size-3.5 shrink-0" />
              <span className="truncate">{t("files.notebook", { name: notebook })}</span>
            </li>
          )}
          {files.map((file, index) => (
            <li
              className="bg-primary-soft text-primary-soft-foreground flex max-w-full items-center gap-1.5 rounded-full py-1 ps-3 pe-1 text-[0.6875rem]"
              key={`${file.name}-${index}`}
            >
              <span className="truncate">{file.name}</span>
              <button
                aria-label={t("files.remove", { name: file.name })}
                className="hover:bg-surface/60 rounded-full p-0.5"
                onClick={() => onFileChange(files.filter((_, i) => i !== index))}
                type="button"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="border-border focus-within:border-border-strong flex items-end gap-1 rounded-3xl border p-1"
        onSubmit={(event) => {
          event.preventDefault();
          setProblem(null);
          onSend();
        }}
      >
        <input
          accept={CHATBOT_FILE_TYPES.join(",")}
          className="hidden"
          multiple
          onChange={(event) => {
            pick(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
          ref={picker}
          type="file"
        />
        <IconButton
          className="size-8"
          icon={Paperclip}
          label={t("files.attach")}
          onClick={() => picker.current?.click()}
          variant="ghost"
        />
        <textarea
          aria-label={t("placeholder")}
          className="placeholder:text-foreground-subtle max-h-32 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[0.8125rem] leading-5 outline-none"
          maxLength={CHATBOT_MAX_TEXT}
          onChange={(event) => onTextChange(event.target.value)}
          onKeyDown={(event) => {
            // Enter sends, Shift+Enter breaks the line; not while an input method is composing.
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={t("placeholder")}
          ref={field}
          rows={1}
          value={text}
        />
        {onVoice && !answering && !text && (
          <IconButton
            className="size-8"
            icon={Mic}
            label={t("tiles.talk")}
            onClick={onVoice}
            variant="ghost"
          />
        )}
        {answering ? (
          <IconButton
            className="bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground size-8 border-0"
            icon={Square}
            label={t("stop")}
            onClick={onStop}
          />
        ) : (
          <IconButton
            className="bg-primary text-primary-foreground hover:bg-primary-hover hover:text-primary-foreground size-8 border-0"
            flip
            disabled={!text.trim()}
            icon={ArrowRight}
            label={t("send")}
            type="submit"
          />
        )}
      </form>
      <p className="text-foreground-subtle mt-1.5 text-center text-[0.6875rem]">
        {usage && usage.used >= usage.limit / 2
          ? t("usage", { used: format.number(usage.used), limit: format.number(usage.limit) })
          : t("disclaimer")}
      </p>
    </div>
  );
};

const ChatbotVoice = ({
  spoken,
  hearing,
  listening,
  failure,
  onMic,
  onKeyboard,
  onCancel,
}: {
  spoken: string;
  hearing: string;
  listening: boolean;
  failure: "blocked" | "failed" | null;
  onMic: () => void;
  onKeyboard: () => void;
  onCancel: () => void;
}) => {
  const t = useTranslations("chatbot.voice");
  const reduce = useReducedMotion();
  const heard = !!(spoken || hearing);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-end px-4 pb-5">
      <div
        aria-live="polite"
        className="font-display flex min-h-0 flex-col-reverse overflow-y-auto text-lg leading-snug font-medium"
      >
        <p>
          {failure ? (
            t(failure)
          ) : heard ? (
            <>
              {spoken}
              <span className="text-foreground-muted">{hearing}</span>
            </>
          ) : (
            <span className="text-foreground-muted">{t(listening ? "listening" : "paused")}</span>
          )}
        </p>
      </div>
      <p className="text-foreground-muted mt-3 text-[0.6875rem]">{t("privacy")}</p>
      <div className="mt-8 flex items-center justify-between">
        <IconButton
          className="bg-surface/70 size-9 border-0"
          icon={Keyboard}
          label={t("keyboard")}
          onClick={onKeyboard}
        />
        <div className="relative">
          {listening && !reduce && (
            <motion.span
              animate={{ scale: [1, 1.35], opacity: [0.25, 0] }}
              className="bg-primary absolute inset-0 rounded-full"
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
            />
          )}
          <button
            aria-label={t(heard ? "send" : listening ? "stop" : "start")}
            className="bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:ring-ring relative grid size-14 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-95"
            onClick={onMic}
            type="button"
          >
            {heard ? (
              <ArrowRight className="size-5 rtl:-scale-x-100" />
            ) : (
              <Mic className="size-5" />
            )}
          </button>
        </div>
        <IconButton
          className="bg-surface/70 size-9 border-0"
          icon={X}
          label={t("cancel")}
          onClick={onCancel}
        />
      </div>
    </div>
  );
};

const ChatbotOffNotice = ({ off }: { off: ChatbotOff }) => {
  const t = useTranslations("chatbot.off");
  return (
    <div className="p-1">
      <div className="bg-primary-soft relative mb-4 h-24 overflow-hidden rounded-xl">
        <ChatbotSwirl className="absolute inset-0 size-full" />
      </div>
      <p className="font-display text-base font-medium">{t("title")}</p>
      <p className="text-foreground-muted mt-2 text-[0.8125rem] leading-relaxed">
        {t(off.reason === "personal" ? "body" : off.onEnable ? "orgAdmin" : "orgMember")}
      </p>
      <p className="text-foreground-muted mt-2 text-[0.8125rem] leading-relaxed">{t("privacy")}</p>
      {off.onEnable && (
        <Button className="mt-5" disabled={off.enabling} onClick={off.onEnable} shape="pill">
          {t("enable")}
        </Button>
      )}
    </div>
  );
};

const HELP = {
  web: ["learner", "limits", "actions", "privacy"],
  studio: ["studio", "actions", "privacy"],
  console: ["org", "actions", "privacy"],
  admin: ["admin", "actions", "privacy"],
} as const;

const ChatHelp = ({ app }: { app: ChatbotApp }) => {
  const t = useTranslations("chatbot.help");
  return (
    <div>
      <p className="font-display mt-1 mb-4 text-base font-medium">{t("title")}</p>
      <dl className="flex flex-col gap-1.5">
        {HELP[app].map((topic, index) => (
          <div className={cn("rounded-xl p-3", shade(index))} key={topic}>
            <dt className="text-[0.8125rem] font-medium">{t(`${topic}.title`)}</dt>
            <dd className="mt-1 text-[0.8125rem] leading-relaxed">{t(`${topic}.body`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
