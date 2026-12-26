// Kinds
import { KINDS } from "./kinds.js";

const INVOICE = /\b(fatura|faturanız|e-arşiv|e-fatura|dekont|makbuz|invoice|receipt|payment received|ödeme alındı|ödemeniz)/i;
// a card statement repeats what the invoices already counted, so it is filed apart
const STATEMENT = /\b(ekstre|hesap özeti|kart borcu|son ödeme tarihi|asgari ödeme|statement)/i;
// sign-ins, codes and password changes: kept and labeled, never left to chance
const SECURITY = /(güvenlik uyarısı|güvenlik bildirimi|yeni cihaz|yeni giriş|oturum açıldı|oturum açma|giriş yapıldı|şifre(niz)? (değiş|sıfırla)|parola(nız)? (değiş|sıfırla)|doğrulama kodu|tek kullanımlık|2fa|iki adımlı|security alert|sign-?in|new device|new login|password (reset|change)|verification code|one-time (code|password)|two-factor|suspicious (activity|sign))/i;
const SECURITY_SENDERS = /^(no-?reply@accounts\.google\.com|security@|account-security|accountprotection\.microsoft\.com$|appleid@id\.apple\.com)/i;
const ROBOT = /^(no-?reply|do-?not-?reply|notifications?|alerts?|security|account|info-?noreply|mailer-daemon)\b/i;

export const domainOf = (address) => String(address || "").split("@").pop().toLowerCase();

// The first rule that fits the mail: an exact sender, its domain (or a parent domain), or a word in the subject.
export function matchRule(rules, mail) {
  const from = String(mail.from || "").toLowerCase();
  const domain = domainOf(from);
  const subject = String(mail.subject || "").toLowerCase();
  return rules.find(
    (r) =>
      (r.field === "from" && r.value === from) ||
      (r.field === "domain" && (domain === r.value || domain.endsWith(`.${r.value}`))) ||
      (r.field === "subject" && subject.includes(r.value)),
  );
}

// A guess from the mail's own signals. `sure` means no need to ask the AI.
export function guess(mail) {
  const subject = String(mail.subject || "");
  const local = String(mail.from || "").split("@")[0];
  if (SECURITY.test(subject) && !mail.promo) return { kind: "security", sure: true, reason: "security word in the subject" };
  if (SECURITY_SENDERS.test(String(mail.from || ""))) return { kind: "security", sure: true, reason: "sent by a security address" };
  // an ad that only mentions statements is left to the AI, never filed as one for sure
  if (STATEMENT.test(subject) && !/fatura|invoice/i.test(subject)) return { kind: "statement", sure: !mail.promo, reason: "statement word in the subject" };
  if (INVOICE.test(subject)) return { kind: "invoice", sure: true, reason: "invoice word in the subject" };
  if (mail.promo) return { kind: "ad", sure: true, reason: "Gmail files it under Promotions" };
  if (INVOICE.test(String(mail.text || "").slice(0, 1500))) return { kind: "invoice", sure: false, reason: "invoice word in the text" };
  if (mail.unsubscribe) return { kind: "newsletter", sure: false, reason: "has an unsubscribe link" };
  if (ROBOT.test(local)) return { kind: "notification", sure: false, reason: "sent by a no-reply address" };
  return { kind: "personal", sure: false, reason: "no list or robot signals" };
}

// Rule first, then a sure guess, then the AI when it is set up. A mail that names an
// invoice in its subject is never handed to the AI, so it can't be thrown away.
export async function classify(mail, { rules = [], ask } = {}) {
  const rule = matchRule(rules, mail);
  if (rule) return { kind: rule.kind, by: "rule", reason: `${rule.field} is ${rule.value}`, rule };
  const g = guess(mail);
  if (g.sure || !ask) return { kind: g.kind, by: "guess", reason: g.reason };
  try {
    const answer = await ask(mail);
    if (KINDS.includes(answer?.kind)) return { ...answer, by: "ai", reason: answer.reason || "the AI decided" };
  } catch (err) {
    return { kind: g.kind, by: "guess", reason: `${g.reason} (AI failed: ${err.message})` };
  }
  return { kind: g.kind, by: "guess", reason: g.reason };
}
