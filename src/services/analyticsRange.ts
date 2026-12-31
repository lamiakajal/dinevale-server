import type { AnalyticsRange } from "../validators/analytics";
import { addDays, localDate, zonedToUtc } from "../utils/zonedTime";

const DAYS: Record<AnalyticsRange, number> = { "7d": 7, "30d": 30, "90d": 90 };

// the days of the chart in the given time zone, oldest first, and the moment the first one starts
export function buildRange(range: AnalyticsRange, timeZone: string, now = new Date()) {
  const today = localDate(now, timeZone);
  const dates = Array.from({ length: DAYS[range] }, (_, i) => addDays(today, i - (DAYS[range] - 1)));

  return { dates, from: zonedToUtc(dates[0], "00:00", timeZone), timeZone };
}

// days with no activity still appear in the chart, with zeros
export function fillDays<T extends Record<string, number>>(dates: string[], rows: Map<string, T>, empty: T) {
  return dates.map((date) => ({ date, ...(rows.get(date) ?? empty) }));
}
