import { localDate, zonedToUtc } from "../utils/zonedTime";

// the last months as "YYYY-MM", oldest first, and the moment the first one starts
export function lastMonths(timeZone: string, count = 12, now = new Date()) {
  const [year, month] = localDate(now, timeZone).split("-").map(Number);
  const months = Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7));

  return { months, from: zonedToUtc(`${months[0]}-01`, "00:00", timeZone) };
}
