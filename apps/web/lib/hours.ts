import type { OperatingHours } from "./api/types";

type Day = OperatingHours["schedule"][number]["days"][number];

const WEEK: Day[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export const DAY_LABELS: Record<Day, string> = {
  MON: "Segunda",
  TUE: "Terça",
  WED: "Quarta",
  THU: "Quinta",
  FRI: "Sexta",
  SAT: "Sábado",
  SUN: "Domingo",
};

export type OpenState =
  | { open: true; allDay: true }
  | { open: true; allDay: false; closes: string }
  | { open: false; opens: string; when: string };

export function luandaNow(now: Date): { day: Day; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Luanda",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { day: parts.weekday.toUpperCase() as Day, time: `${parts.hour}:${parts.minute}` };
}

/** `null` quando a API não considera o horário fiável: não adivinhamos. */
export function openState(
  hours: Pick<OperatingHours, "reliable" | "is_24h" | "schedule">,
  now: Date,
): OpenState | null {
  if (!hours.reliable) return null;
  if (hours.is_24h) return { open: true, allDay: true };
  if (!hours.schedule.length) return null;

  const { day, time } = luandaNow(now);
  const slotsOn = (d: Day) =>
    hours.schedule.filter((slot) => slot.days.includes(d)).sort((a, b) => a.opens.localeCompare(b.opens));

  // Mesmos limites inclusivos que a API usa em `availableNow`.
  const current = slotsOn(day).find((slot) => time >= slot.opens && time <= slot.closes);
  if (current) return { open: true, allDay: false, closes: current.closes };

  for (let offset = 0; offset <= 7; offset++) {
    const target = WEEK[(WEEK.indexOf(day) + offset) % 7];
    const next = slotsOn(target).find((slot) => offset > 0 || slot.opens > time);
    if (next) {
      const when = offset === 0 ? "hoje" : offset === 1 ? "amanhã" : DAY_LABELS[target].toLowerCase();
      return { open: false, opens: next.opens, when };
    }
  }
  return null;
}

/** Horário semanal, juntando dias seguidos iguais ("Segunda a sexta"). */
export function weekTable(hours: Pick<OperatingHours, "schedule">): { label: string; hours: string }[] {
  const groups: { first: Day; last: Day; hours: string }[] = [];
  for (const day of WEEK) {
    const text = hours.schedule
      .filter((slot) => slot.days.includes(day))
      .map((slot) => `${slot.opens} – ${slot.closes}`)
      .join(", ");
    const previous = groups.at(-1);
    if (previous?.hours === text) previous.last = day;
    else groups.push({ first: day, last: day, hours: text });
  }
  return groups.map(({ first, last, hours: text }) => ({
    label: first === last ? DAY_LABELS[first] : `${DAY_LABELS[first]} a ${DAY_LABELS[last].toLowerCase()}`,
    hours: text,
  }));
}
