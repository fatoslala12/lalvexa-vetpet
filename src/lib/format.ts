const TIME_ZONE = "Europe/Tirane";

export function formatDate(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
    .format(date)
    .replaceAll("/", ".");
}

export function formatTime(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDateTime(value: Date | string) {
  return `${formatDate(value)} ${formatTime(value)}`;
}

function groupThousands(value: number) {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const digits = String(Math.abs(rounded));
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

export function formatMoney(amount: number) {
  return `${groupThousands(amount)} ALL`;
}

export function formatNumber(value: number) {
  return groupThousands(value);
}

export function tiraneYmd(reference: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(reference);
}

export function startOfTiraneYmd(ymd: string) {
  for (const offset of ["+01:00", "+02:00"]) {
    const candidate = new Date(`${ymd}T00:00:00${offset}`);
    if (tiraneYmd(candidate) === ymd && tiraneHour(candidate) === 0) {
      return candidate;
    }
  }
  return new Date(`${ymd}T00:00:00+01:00`);
}

export function shiftYmd(ymd: string, days: number) {
  const date = new Date(`${ymd}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekdayOfYmd(ymd: string) {
  const noon = new Date(`${ymd}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(noon);
  return { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[weekday] ?? 1;
}

export function weekDays(ymd: string) {
  const monday = shiftYmd(ymd, 1 - weekdayOfYmd(ymd));
  return Array.from({ length: 7 }, (_, index) => shiftYmd(monday, index));
}

export function monthGrid(ymd: string) {
  const [year, month] = ymd.split("-").map(Number);
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const start = shiftYmd(first, 1 - weekdayOfYmd(first));
  return Array.from({ length: 42 }, (_, index) => shiftYmd(start, index));
}

export function startOfTiraneDay(reference = new Date()) {
  const ymd = tiraneYmd(reference);
  for (const offset of ["+01:00", "+02:00"]) {
    const candidate = new Date(`${ymd}T00:00:00${offset}`);
    if (tiraneYmd(candidate) === ymd && tiraneHour(candidate) === 0) {
      return candidate;
    }
  }
  return new Date(`${ymd}T00:00:00+01:00`);
}

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function tiraneHour(date: Date) {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      hour12: false,
    }).format(date),
  );
}

export { TIME_ZONE };
