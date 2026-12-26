const CURRENCY = { "₺": "TRY", tl: "TRY", try: "TRY", $: "USD", usd: "USD", "€": "EUR", eur: "EUR", "£": "GBP", gbp: "GBP" };

const NUM = String.raw`\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const MONEY = new RegExp(
  String.raw`(?<pre>[₺$€£])\s?(?<a>${NUM})|(?<b>${NUM})\s?(?<post>[₺€£]|TL|TRY|USD|EUR|GBP)(?![a-z])`,
  "gi",
);
// the total usually follows one of these words
const TOTAL = /(toplam|genel toplam|tutar|ödenecek|ödenen|total|amount|due|charged)/gi;

// a $0.00 bill has an amount; only a missing one asks to be filled in
export const hasAmount = (invoice) => Number.isFinite(invoice?.amount);

// "1.234,56" and "1,234.56" are both 1234.56; a lone "1.234" is a thousand
export function toNumber(raw) {
  const s = raw.replace(/\s/g, "");
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  if (last === -1) return Number(s);
  const decimals = s.length - last - 1;
  if (decimals === 3) return Number(s.replace(/[.,]/g, ""));
  return Number(`${s.slice(0, last).replace(/[.,]/g, "")}.${s.slice(last + 1)}`);
}

// e-Arşiv PDFs write "Vergiler Dahil Toplam Tutar 50,00" with no currency; strongest phrase first
const BARE = ["ödenecek tutar", "vergiler dahil toplam tutar", "genel toplam", "toplam tutar"];
function bareTotal(text) {
  const s = String(text || "").toLocaleLowerCase("tr");
  for (const phrase of BARE) {
    const m = s.match(new RegExp(`${phrase}\\s*:?\\s*(\\d{1,3}(?:[.,]\\d{3})*[.,]\\d{2})(?!\\d)`));
    if (m) return { amount: toNumber(m[1]), currency: "TRY" };
  }
  return undefined;
}

// The invoice total in a mail text: the largest amount right after a "total" word, else the largest amount.
export function findAmount(text) {
  const found = [...String(text || "").matchAll(MONEY)].map((m) => {
    const g = m.groups;
    return {
      at: m.index,
      amount: toNumber(g.a || g.b),
      currency: CURRENCY[(g.pre || g.post).toLowerCase()],
    };
  }).filter((f) => f.amount >= 0 && f.amount < 10_000_000);
  if (!found.length) return bareTotal(text);

  const marks = [...String(text).matchAll(TOTAL)].map((m) => m.index + m[0].length);
  const near = found.filter((f) => marks.some((at) => f.at >= at && f.at - at < 60));
  const pick = (list) => list.reduce((a, b) => (b.amount > a.amount ? b : a));
  const { amount, currency } = pick(near.length ? near : found);
  return { amount, currency };
}
