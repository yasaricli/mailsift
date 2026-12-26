import assert from "node:assert/strict";
import { findAmount, toNumber } from "./amount.js";

assert.equal(toNumber("1.234,56"), 1234.56);
assert.equal(toNumber("1,234.56"), 1234.56);
assert.equal(toNumber("1.234"), 1234);
assert.equal(toNumber("12,5"), 12.5);
assert.equal(toNumber("12 345,00"), 12345);

assert.deepEqual(findAmount("Fatura tutarı: 349,90 TL"), { amount: 349.9, currency: "TRY" });
assert.deepEqual(findAmount("Total charged $20.00"), { amount: 20, currency: "USD" });
assert.deepEqual(findAmount("Ürün 100,00 TL, kargo 29,90 TL. Genel toplam: 129,90 TL"), { amount: 129.9, currency: "TRY" });
assert.deepEqual(findAmount("€9,99 per month"), { amount: 9.99, currency: "EUR" });
assert.deepEqual(findAmount("Ödenecek tutar ₺1.249,00"), { amount: 1249, currency: "TRY" });
assert.equal(findAmount("No money here, just 2026 and 12 items"), undefined);
// "TLS" is not lira
assert.equal(findAmount("uses 1.3 TLS"), undefined);

assert.deepEqual(findAmount("Vergiler Öncesi Toplam Tutar 41,66 Vergiler Dahil Toplam Tutar 50,00 TYG"), { amount: 50, currency: "TRY" });
console.log("amount ok");
assert.deepEqual(findAmount("Cloudflare bill $0.00 due on Dec 22"), { amount: 0, currency: "USD" });
console.log("zero ok");
