import { create } from "zustand";

/** A notebook as the chatbot sends it: the code people see, and the last error. */
export interface ChatbotNotebook {
  path: string;
  /** Code cells in order, joined. */
  code: string;
  /** The most recent error in the notebook, if a cell failed. */
  error: string | null;
}

interface ChatbotContextState {
  /** Reads the open notebook when a question is sent; null when none is open. */
  readNotebook: (() => ChatbotNotebook | null) | null;
  /** The open notebook's file name. */
  notebook: string | null;
  setNotebookReader: (reader: (() => ChatbotNotebook | null) | null, name?: string) => void;
}

/**
 * What the current page offers the chatbot beyond its address. The notebook
 * editor registers a reader rather than its content, so nothing is copied on
 * every keystroke and the chatbot always gets the code as it is right now.
 */
export const useChatbotContext = create<ChatbotContextState>()((set) => ({
  readNotebook: null,
  notebook: null,
  setNotebookReader: (reader, name) =>
    set({ readNotebook: reader, notebook: reader ? (name ?? null) : null }),
}));
