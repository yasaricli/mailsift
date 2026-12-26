// Kinds
import { KINDS } from "./kinds.js";

const PROMPT = `You sort one email for its owner. Answer with JSON only:
{"kind": one of ${KINDS.map((k) => `"${k}"`).join(", ")}, "reason": short reason, "vendor": company name or null, "amount": invoice total as a number or null, "currency": "TRY" | "USD" | "EUR" | "GBP" | null}
- ad: a sale, campaign, offer or marketing from a company
- newsletter: articles, digests, product news the owner subscribed to
- notification: automatic account, security, shipping, build or app messages
- invoice: an invoice, receipt, bill, statement or payment confirmation
- personal: written by a person to the owner, or anything that needs an answer
- other: none of these
vendor, amount and currency only for invoices.`;

// Asks an OpenAI-compatible chat endpoint (LiteLLM, Ollama, llama.cpp, OpenAI…) what the mail is.
export async function askAi({ url, model, key }, mail) {
  const res = await fetch(`${url.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(key && { authorization: `Bearer ${key}` }) },
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: `From: ${mail.name || ""} <${mail.from}>\nSubject: ${mail.subject}\n\n${String(mail.text || "").slice(0, 1500)}` },
      ],
    }),
  });
  if (!res.ok) throw new Error(`AI answered ${res.status}`);
  const content = (await res.json()).choices?.[0]?.message?.content || "";
  const json = content.match(/\{[\s\S]*\}/);
  if (!json) throw new Error("AI gave no JSON");
  const { kind, reason, vendor, amount, currency } = JSON.parse(json[0]);
  const invoice = kind === "invoice" && Number(amount) > 0 ? { vendor: vendor || undefined, amount: Number(amount), currency: currency || undefined } : undefined;
  return { kind, reason, invoice };
}
