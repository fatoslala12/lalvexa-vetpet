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

export function formatMoney(amount: number) {
  const formatted = new Intl.NumberFormat("sq-AL", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `${formatted} ALL`;
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("sq-AL", { maximumFractionDigits: 0 }).format(value);
}

function tiraneYmd(reference: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(reference);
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
