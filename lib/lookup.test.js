import assert from "node:assert/strict";

// Lib
import { amountFromSource, invoiceLinks, isPrivate } from "./lookup.js";

assert.deepEqual(invoiceLinks('<a href="https://x.co/t?a=1&amp;b=2"><b>Faturaya git</b></a> <a href="https://x.co/app">App Store</a>'), ["https://x.co/t?a=1&b=2"]);
assert.ok(isPrivate("192.168.1.5") && isPrivate("10.0.0.1") && isPrivate("127.0.0.1") && isPrivate("::1") && isPrivate("::ffff:10.1.1.1"));
assert.ok(!isPrivate("104.16.1.1"));

// a minimal one-page PDF saying the total
const pdf = (text) => {
  const stream = `BT /F1 12 Tf 50 700 Td (${text}) Tj ET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n";
  const at = objs.map((o, i) => { const pos = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out);
};
const eml = (html, attach) => [
  "From: a@b.co", "Subject: Fatura", "MIME-Version: 1.0", 'Content-Type: multipart/mixed; boundary="X"', "",
  "--X", "Content-Type: text/html; charset=utf-8", "", html,
  ...(attach ? ["--X", "Content-Type: application/pdf", 'Content-Disposition: attachment; filename="f.pdf"', "Content-Transfer-Encoding: base64", "", attach.toString("base64")] : []),
  "--X--", "",
].join("\r\n");

assert.deepEqual(await amountFromSource(eml("<p>Faturan ekte</p>", pdf("Genel Toplam 245,90 TL"))), { amount: 245.9, currency: "TRY" });
// a link into the home network is never opened
assert.equal(await amountFromSource(eml('<a href="http://127.0.0.1:4500/fatura">Faturaya git</a>')), undefined);
console.log("lookup ok");
