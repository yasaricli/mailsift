import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";

// Kinds
import { KINDS } from "./kinds.js";

const PROMPT = `You sort one email for its owner. Answer with JSON only:
{"kind": one of ${KINDS.map((k) => `"${k}"`).join(", ")}, "reason": short reason, "vendor": company name or null, "amount": invoice total as a number or null, "currency": "TRY" | "USD" | "EUR" | "GBP" | null}
- ad: a sale, campaign, offer or marketing from a company
- newsletter: articles, digests, product news the owner subscribed to
- notification: automatic account, security, shipping, build or app messages
- security: a sign-in alert, new device, password change or reset, verification or one-time code, suspicious activity on an account
- invoice: an invoice, receipt, bill or payment confirmation for something bought
- statement: a credit card or bank account statement (ekstre, hesap özeti), not an offer about one
- personal: written by a person to the owner, or anything that needs an answer
- other: none of these
vendor, amount and currency only for invoices.`;

const userText = (mail) => `From: ${mail.name || ""} <${mail.from}>\nSubject: ${mail.subject}\n\n${String(mail.text || "").slice(0, 1500)}`;

const toAnswer = ({ kind, reason, vendor, amount, currency }) => {
  const invoice = kind === "invoice" && typeof amount === "number" && amount >= 0 ? { vendor: vendor || undefined, amount: Number(amount), currency: currency || undefined } : undefined;
  return { kind, reason, invoice };
};

const SCHEMA = {
  type: "object",
  properties: {
    kind: { type: "string", enum: KINDS },
    reason: { type: "string" },
    vendor: { type: ["string", "null"] },
    amount: { type: ["number", "null"] },
    currency: { type: ["string", "null"], enum: ["TRY", "USD", "EUR", "GBP", null] },
  },
  required: ["kind", "reason", "vendor", "amount", "currency"],
  additionalProperties: false,
};

// The Anthropic API through its own SDK, with the answer held to SCHEMA
async function askAnthropic({ model, key }, mail) {
  const client = new Anthropic({ apiKey: key, timeout: 60_000 });
  const response = await client.messages.parse({
    model,
    max_tokens: 1024,
    // sorting one mail needs no long thinking
    output_config: { effort: "low", format: jsonSchemaOutputFormat(SCHEMA) },
    system: PROMPT,
    messages: [{ role: "user", content: userText(mail) }],
  });
  if (response.stop_reason !== "end_turn" || !response.parsed_output) throw new Error(`AI stopped: ${response.stop_reason}`);
  return toAnswer(response.parsed_output);
}

const isAnthropic = (url) => new URL(url).hostname.endsWith("anthropic.com");

// Asks the AI what the mail is: the Anthropic API, or any OpenAI-compatible chat endpoint (LiteLLM, Ollama, llama.cpp, OpenAI…).
export async function askAi({ url, model, key }, mail) {
  if (isAnthropic(url)) return askAnthropic({ model, key }, mail);
  const res = await fetch(`${url.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(key && { authorization: `Bearer ${key}` }) },
    signal: AbortSignal.timeout(60_000),
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: userText(mail) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`AI answered ${res.status}`);
  const content = (await res.json()).choices?.[0]?.message?.content || "";
  const json = content.match(/\{[\s\S]*\}/);
  if (!json) throw new Error("AI gave no JSON");
  return toAnswer(JSON.parse(json[0]));
}
