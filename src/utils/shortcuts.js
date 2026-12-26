import { fill } from "@/i18n";

const MIN = 60_000;
const DAY = 86_400_000;

export const timeAgo = (date, t) => {
  if (!date) return "";
  const ms = Date.now() - new Date(date).getTime();
  if (ms < MIN) return t.ago.now;
  if (ms < 60 * MIN) return fill(t.ago.m, { n: Math.floor(ms / MIN) });
  if (ms < DAY) return fill(t.ago.h, { n: Math.floor(ms / (60 * MIN)) });
  return fill(t.ago.d, { n: Math.floor(ms / DAY) });
};

export const startOfDay = (date = new Date()) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const monthKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

// the last `count` months as keys, oldest first, ending with this month
export const lastMonths = (count) => {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => monthKey(new Date(now.getFullYear(), now.getMonth() - count + 1 + i, 1)));
};

export const monthName = (key, lang, style = "long") => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(lang, { month: style, ...(style === "long" && { year: "numeric" }) });
};

export const dayLabel = (date, t, lang) => {
  const day = startOfDay(date).getTime();
  const today = startOfDay().getTime();
  if (day === today) return t.day.today;
  if (day === today - DAY) return t.day.yesterday;
  return new Date(date).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
};

export const clock = (date, lang) => new Date(date).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });

export const shortDate = (date, lang) => new Date(date).toLocaleDateString(lang, { day: "numeric", month: "short" });

export const money = (amount, currency, lang, digits = 2) =>
  new Intl.NumberFormat(lang, { style: "currency", currency: currency || "TRY", maximumFractionDigits: digits, minimumFractionDigits: digits }).format(amount || 0);

export const initials = (name, address) => {
  const words = String(name || address || "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/);
  return ((words[0]?.[0] || "?") + (words[1]?.[0] || "")).toUpperCase();
};

// the same sender always gets the same color
export const hueOf = (text) => [...String(text || "")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
