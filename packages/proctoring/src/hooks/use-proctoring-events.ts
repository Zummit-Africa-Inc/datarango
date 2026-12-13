"use client";

import { useCallback, useRef, useState } from "react";

import type { ProctoringClientEvent, ProctoringClientEventType } from "../types";

const MAX_EVENTS = 200;

export function useProctoringEvents() {
  const [events, setEvents] = useState<ProctoringClientEvent[]>([]);
  const nextId = useRef(0);

  const recordEvent = useCallback((type: ProctoringClientEventType) => {
    const event: ProctoringClientEvent = {
      id: ++nextId.current,
      type,
      timestamp: Date.now(),
    };
    setEvents((current) => [...current.slice(-(MAX_EVENTS - 1)), event]);
    return event;
  }, []);

  const clearEvents = useCallback(() => setEvents([]), []);

  return { events, recordEvent, clearEvents };
}
