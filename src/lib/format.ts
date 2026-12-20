export const REGION_LOCALE = "lv-LV";
export const LANGUAGE_LOCALE = "en-GB";
export const CURRENCY = "EUR";
export const COUNTRY = "Latvia";
export const COUNTRY_CODE = "LV";
export const DISTANCE_UNIT = "km";

export function formatMoney(cents: number, currency: string = CURRENCY): string {
  return new Intl.NumberFormat(REGION_LOCALE, { style: "currency", currency }).format(cents / 100);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(REGION_LOCALE).format(value);
}

export function formatKm(km: number): string {
  return `${formatNumber(km)} ${DISTANCE_UNIT}`;
}

export function formatDate(value: Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat(REGION_LOCALE, { day: "2-digit", month: "2-digit", year: "numeric", ...opts }).format(
    new Date(value),
  );
}

export function formatDateTime(value: Date | string): string {
  return formatDate(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

export function formatNamed(value: Date | string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(LANGUAGE_LOCALE, { hourCycle: "h23", ...opts }).format(new Date(value));
}

export function formatRelative(value: Date | string, now: Date = new Date()): string {
  const diff = (new Date(value).getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(LANGUAGE_LOCALE, { numeric: "auto" });
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

const ACRONYMS = new Set(["SUV", "VIN", "GPS"]);

export function titleCase(value: string): string {
  if (ACRONYMS.has(value)) return value;
  return value
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function toDateTimeLocal(value: Date | string): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function toDateInput(value: Date | string): string {
  return toDateTimeLocal(value).slice(0, 10);
}
