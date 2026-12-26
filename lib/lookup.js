import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import { simpleParser } from "mailparser";
import { extractText } from "unpdf";

// Lib
import { findAmount } from "./amount.js";

const MAX_BYTES = 5_000_000;
const HOPS = 5;
// a link worth opening says it leads to the invoice
const INVOICE_LINK = /fatura|invoice|e-?ar[sş]iv|receipt|makbuz|dekont|ekstre/i;

const privateV4 = (ip) => {
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
};
const privateV6 = (ip) => {
  const s = ip.toLowerCase();
  if (s.startsWith("::ffff:")) return privateV4(s.slice(7));
  return s === "::1" || s === "::" || s.startsWith("fc") || s.startsWith("fd") || s.startsWith("fe80");
};
export const isPrivate = (ip) => (isIP(ip) === 4 ? privateV4(ip) : privateV6(ip));

// A link from a mail is untrusted: it must not reach the home network Mailsift runs in.
async function assertPublic(url) {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("not a web link");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [{ address: host }] : await dnsLookup(host, { all: true });
  if (ips.some(({ address }) => isPrivate(address))) throw new Error("link points to a private address");
}

// shortcut: the address is checked, then fetch resolves it again (DNS rebinding); pin the IP if this ever faces hostile senders at scale
async function download(href) {
  let url = new URL(href);
  for (let hop = 0; hop < HOPS; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15_000), headers: { "user-agent": "Mailsift" } });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (Number(res.headers.get("content-length")) > MAX_BYTES) throw new Error("too large");
    const body = Buffer.from(await res.arrayBuffer());
    if (body.length > MAX_BYTES) throw new Error("too large");
    return { type: res.headers.get("content-type") || "", body };
  }
  throw new Error("too many redirects");
}

const pdfText = async (buf) => (await extractText(new Uint8Array(buf), { mergePages: true })).text;
const htmlText = (html) => String(html).replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>/gi, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const isPdf = (type, body) => type.includes("pdf") || body.subarray(0, 5).toString() === "%PDF-";

// The <a href> links whose text or address says they lead to the invoice
export const invoiceLinks = (html) =>
  [...String(html || "").matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(([, href, text]) => ({ href: href.replace(/&amp;/g, "&"), text: htmlText(text) }))
    .filter(({ href, text }) => /^https?:/i.test(href) && INVOICE_LINK.test(`${text} ${href}`))
    .map(({ href }) => href)
    .filter((href, i, all) => all.indexOf(href) === i)
    .slice(0, 3);

// Looks for the total in the whole mail: its full text, attached PDFs, then the invoice links.
export async function amountFromSource(source) {
  if (!source) return undefined;
  const parsed = await simpleParser(source);
  const inText = findAmount(parsed.text || htmlText(parsed.html || ""));
  if (inText) return inText;
  for (const file of parsed.attachments || []) {
    if (!isPdf(file.contentType || "", file.content)) continue;
    const found = findAmount(await pdfText(file.content).catch(() => ""));
    if (found) return found;
  }
  for (const href of invoiceLinks(parsed.html)) {
    try {
      const { type, body } = await download(href);
      const found = findAmount(isPdf(type, body) ? await pdfText(body) : htmlText(body.toString("utf8")));
      if (found) return found;
    } catch {
      // a dead or refused link just means no amount from it
    }
  }
  return undefined;
}
