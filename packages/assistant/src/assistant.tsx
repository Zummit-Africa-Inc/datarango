"use client";

import { FLAGS, useFlag } from "@datarango/api";
import { Chatbot, useChatbotContext, type ChatbotApp } from "@datarango/ui";

import { useAssistant } from "./use-assistant";

export interface AssistantProps {
  app: ChatbotApp;
  user: { name: string; avatarUrl?: string | null } | null;
  /** Whether this person may turn AI on for the active organization. */
  canManageOrgAi?: boolean;
}

const Connected = ({
  app,
  user,
  canManageOrgAi = false,
}: AssistantProps & { user: NonNullable<AssistantProps["user"]> }) => {
  const assistant = useAssistant(app, canManageOrgAi);
  // Only whether one is open: its code is read when a question is sent.
  const notebook = useChatbotContext((s) => s.notebook);
  return <Chatbot app={app} notebook={notebook} user={user} {...assistant} />;
};

/** The assistant button and panel, for one app's shell. Hidden while its feature flag is off. */
export const Assistant = (props: AssistantProps) => {
  const on = useFlag(FLAGS.chatbot);
  if (!on || !props.user) return null;
  return <Connected {...props} user={props.user} />;
};
