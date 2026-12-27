import type { ApiDay, ApiIncident, ApiStatus } from "@/hooks/status";

export type Overall = "normal" | "restarting" | "down" | "partial" | "unavailable";

/** One line for the whole page: the worst thing that is true of any service. */
export const overallStatus = (services: ApiStatus[]): Overall => {
  const count = (status: ApiStatus["status"]) =>
    services.filter((service) => service.status === status).length;
  if (count("unhealthy") > 0) return "down";
  if (count("restarting") > 0) return "restarting";
  if (count("unknown") === services.length) return "unavailable";
  return count("unknown") > 0 ? "partial" : "normal";
};

export interface DaySlot {
  date: string;
  /** Null on a day nobody was watching. Never drawn as up or down. */
  day: ApiDay | null;
}

/** A slot for each day from `from` to `generatedAt`, UTC, watched or not. */
export const daySlots = (from: string, generatedAt: string, days: ApiDay[]): DaySlot[] => {
  const known = new Map(days.map((day) => [day.date, day]));
  const last = generatedAt.slice(0, 10);
  const slots: DaySlot[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  while (slots.length < 400) {
    const date = cursor.toISOString().slice(0, 10);
    if (date > last) break;
    slots.push({ date, day: known.get(date) ?? null });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return slots;
};

export interface ServiceIncident extends ApiIncident {
  service: string;
}

/** Every service's incidents in one list, newest first. */
export const allIncidents = (services: ApiStatus[]): ServiceIncident[] =>
  services
    .flatMap(({ service, incidents }) => incidents.map((incident) => ({ ...incident, service })))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
