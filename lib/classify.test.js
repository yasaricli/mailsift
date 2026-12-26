import assert from "node:assert/strict";
import { classify, guess, matchRule } from "./classify.js";

const rules = [
  { field: "domain", value: "shop.example", kind: "ad" },
  { field: "from", value: "boss@work.example", kind: "personal" },
  { field: "subject", value: "weekly digest", kind: "newsletter" },
];

assert.equal(matchRule(rules, { from: "deals@shop.example" }).kind, "ad");
assert.equal(matchRule(rules, { from: "deals@mail.shop.example" }).kind, "ad", "parent domain counts");
assert.equal(matchRule(rules, { from: "deals@notshop.example" }), undefined, "a suffix is not a domain");
assert.equal(matchRule(rules, { from: "x@y.example", subject: "Your Weekly Digest" }).kind, "newsletter");

assert.equal(guess({ subject: "E-Arşiv Faturanız" }).kind, "invoice");
assert.equal(guess({ subject: "Big sale", promo: true }).kind, "ad");
assert.equal(guess({ subject: "Hello", unsubscribe: true }).kind, "newsletter");
assert.equal(guess({ subject: "Your weekly summary", from: "no-reply@accounts.example" }).kind, "notification");
assert.equal(guess({ subject: "Lunch?", from: "ayse@example.com" }).kind, "personal");

// the AI is asked only when the guess is unsure, and an invoice subject never reaches it
let asked = 0;
const ask = async () => (asked++, { kind: "ad", reason: "looks like a campaign" });
assert.equal((await classify({ subject: "Faturanız hazır", unsubscribe: true }, { ask })).kind, "invoice");
assert.equal(asked, 0);
const ai = await classify({ subject: "Hello", unsubscribe: true }, { ask });
assert.deepEqual([ai.kind, ai.by, asked], ["ad", "ai", 1]);
const broken = await classify({ subject: "Hello", unsubscribe: true }, { ask: async () => { throw new Error("down"); } });
assert.deepEqual([broken.kind, broken.by], ["newsletter", "guess"]);
assert.equal((await classify({ from: "deals@shop.example" }, { rules, ask })).by, "rule");

console.log("classify ok");
// card statements are filed apart so the invoice totals don't count spending twice
assert.deepEqual(guess({ subject: "Kredi Kartı Ekstreniz Hazır" }), { kind: "statement", sure: true, reason: "statement word in the subject" });
assert.equal(guess({ subject: "Wings ile ekstrelerinizi taksit taksit ödeyin", promo: true }).sure, false);
console.log("statement ok");
// a phone bill's due date is still a bill
assert.equal(guess({ subject: "Mobil E-Fatura Son Ödeme Tarihi 26/10/2026" }).kind, "invoice");
{
  const { actionFor } = await import("./kinds.js");
  assert.equal(actionFor("invoice", { invoice: "delete" }), "keep");
  assert.equal(actionFor("statement", { statement: "trash" }), "trash");
  assert.equal(actionFor("ad", { ad: "delete" }), "delete");
}
// security mails are recognised from the subject or the sender, and are never thrown away
assert.equal(guess({ subject: "Güvenlik uyarısı: Mac'te yeni oturum açıldı" }).kind, "security");
assert.equal(guess({ subject: "Your verification code is 482913" }).kind, "security");
assert.equal(guess({ subject: "Anything", from: "no-reply@accounts.google.com" }).kind, "security");
assert.equal(guess({ subject: "Şifreniz değiştirildi" }).kind, "security");
{
  const { actionFor } = await import("./kinds.js");
  assert.equal(actionFor("security", { security: "delete" }), "keep");
}
console.log("security ok");
