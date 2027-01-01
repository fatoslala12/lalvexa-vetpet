function pad(value: number) {
  return String(value).padStart(2, "0");
}

function validYmd(year: number, month: number, day: number) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parseAlbanianDate(value: string) {
  const text = value.trim();
  if (!text) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const local = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text);
  const year = iso ? Number(iso[1]) : local ? Number(local[3]) : NaN;
  const month = iso ? Number(iso[2]) : local ? Number(local[2]) : NaN;
  const day = iso ? Number(iso[3]) : local ? Number(local[1]) : NaN;
  if (!validYmd(year, month, day)) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function formatAlbanianDateInput(value: string) {
  const parsed = parseAlbanianDate(value);
  if (!parsed) return "";
  const [year, month, day] = parsed.split("-");
  return `${day}.${month}.${year}`;
}

export function parseAlbanianTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return `${pad(hour)}:${pad(minute)}`;
}

export function parseAlbanianDateTime(value: string) {
  const text = value.trim().replace(",", " ").replace(/\s+/g, " ");
  if (!text) return null;
  const iso = /^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{2})$/.exec(text);
  if (iso) {
    const date = parseAlbanianDate(iso[1]);
    const time = parseAlbanianTime(`${iso[2]}:${iso[3]}`);
    return date && time ? `${date}T${time}` : null;
  }
  const local = /^(\d{1,2}[./-]\d{1,2}[./-]\d{4}) (\d{1,2}):(\d{2})$/.exec(text);
  if (!local) return null;
  const date = parseAlbanianDate(local[1]);
  const time = parseAlbanianTime(`${local[2]}:${local[3]}`);
  return date && time ? `${date}T${time}` : null;
}

export function formatAlbanianDateTimeInput(value: string) {
  const parsed = parseAlbanianDateTime(value);
  if (!parsed) return "";
  const [date, time] = parsed.split("T");
  return `${formatAlbanianDateInput(date)} ${time}`;
}
