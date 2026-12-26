import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";

// Config
import { SECRET_KEY } from "./config.js";

// Crypto
import { open } from "./crypto.js";

// a first sync can find thousands of mails; each run takes the oldest of these, the next run goes on
export const PER_RUN = 100;

export function connect(account, pass) {
  return new ImapFlow({
    host: account.host,
    port: account.port || 993,
    secure: true,
    auth: { user: account.email, pass: pass || open(account.pass, SECRET_KEY) },
    logger: false,
  });
}

// Signs in once with the given password, so a wrong one is caught before it is saved.
export async function testLogin(account, pass) {
  const client = connect(account, pass);
  try {
    await client.connect();
  } catch (err) {
    throw new Error(err.authenticationFailed ? "The mail server refused this email and app password." : err.message);
  } finally {
    await client.logout().catch(() => {});
  }
}

// Trash and All Mail are named differently per server and language; the flags say which is which.
export async function folders(client) {
  const list = await client.list();
  const by = (flag) => list.find((f) => f.specialUse === flag)?.path;
  return { trash: by("\\Trash"), archive: by("\\All") || by("\\Archive") };
}

const textOf = (parsed) =>
  (parsed.text || String(parsed.html || "").replace(/<style[\s\S]*?<\/style>|<[^>]+>/gi, " ").replace(/&nbsp;/g, " "))
    .replace(/\s+/g, " ")
    .trim();

// New inbox mails since the last run, oldest first. Returns the mails and where to go on from.
export async function fetchNew(client, account) {
  const lock = await client.getMailboxLock("INBOX");
  try {
    const uidValidity = String(client.mailbox.uidValidity);
    const fresh = uidValidity !== account.uidValidity || !account.lastUid;
    const found = fresh
      ? await client.search({ since: account.since || new Date() }, { uid: true })
      : (await client.search({ uid: `${account.lastUid + 1}:*` }, { uid: true })).filter((uid) => uid > account.lastUid);
    const uids = (found || []).sort((a, b) => a - b).slice(0, PER_RUN);
    if (!uids.length) return { mails: [], uidValidity, lastUid: fresh ? 0 : account.lastUid, left: 0 };
    const left = found.length - uids.length;

    const range = uids.join(",");
    const promos = client.capabilities.has("X-GM-EXT-1")
      ? new Set(await client.search({ uid: range, gmraw: "category:promotions" }, { uid: true }))
      : new Set();

    const mails = [];
    // the first 64 KB carry the headers and enough text to judge a mail
    for await (const m of client.fetch(range, { uid: true, source: { maxLength: 65_536 } }, { uid: true })) {
      // a mail removed between the search and the fetch comes back without a body
      if (!m.source) continue;
      const parsed = await simpleParser(m.source);
      const from = parsed.from?.value?.[0] || {};
      mails.push({
        uid: m.uid,
        messageId: parsed.messageId || `uid-${uidValidity}-${m.uid}`,
        from: String(from.address || "").toLowerCase(),
        name: from.name || "",
        subject: parsed.subject || "",
        date: parsed.date || new Date(),
        text: textOf(parsed).slice(0, 4000),
        unsubscribe: parsed.headers.has("list-unsubscribe"),
        promo: promos.has(m.uid),
      });
    }
    return { mails, uidValidity, lastUid: uids.at(-1), left };
  } finally {
    lock.release();
  }
}

// The uids of one mail in a folder, found by its Message-ID (uids change when a mail moves)
async function locate(client, msg) {
  if (msg.messageId.startsWith("uid-")) return msg.uidValidity === String(client.mailbox.uidValidity) ? [msg.uid] : [];
  return (await client.search({ header: { "message-id": msg.messageId } }, { uid: true })) || [];
}

async function inFolder(client, path, run) {
  if (!path) throw new Error("The mail server has no folder for this.");
  const lock = await client.getMailboxLock(path);
  try {
    return await run();
  } finally {
    lock.release();
  }
}

// The whole mail, attachments included, while it is still in the inbox
export async function fullSource(client, msg) {
  return inFolder(client, "INBOX", async () => {
    const [uid] = await locate(client, msg);
    if (!uid) return undefined;
    const m = await client.fetchOne(String(uid), { source: { maxLength: 10_000_000 } }, { uid: true });
    return m?.source;
  });
}

// Does what was decided: label an invoice, then keep, archive or trash it.
export async function apply(client, box, msg) {
  await inFolder(client, "INBOX", async () => {
    const uids = await locate(client, msg);
    if (!uids.length) throw new Error("The mail is no longer in the inbox.");
    if (msg.label) await client.messageFlagsAdd(uids, [msg.label], { uid: true, useLabels: true });
    if (msg.read) await client.messageFlagsAdd(uids, ["\\Seen"], { uid: true });
    if (msg.action === "trash") await client.messageMove(uids, box.trash, { uid: true });
    if (msg.action === "archive") await client.messageMove(uids, box.archive, { uid: true });
    // Gmail only archives a mail expunged from the inbox; gone for good means out of the trash too
    if (msg.action === "delete") await client.messageMove(uids, box.trash, { uid: true });
  });
  if (msg.action !== "delete") return;
  await inFolder(client, box.trash, async () => {
    const uids = await locate(client, msg);
    if (uids.length) await client.messageDelete(uids, { uid: true });
  });
}

// Puts the mail back in the inbox the way it was.
export async function undo(client, box, msg) {
  if (msg.action === "delete") throw new Error("A deleted mail cannot be brought back.");
  if (msg.action === "trash") {
    await inFolder(client, box.trash, async () => {
      const uids = await locate(client, msg);
      if (!uids.length) throw new Error("The mail is no longer in the trash.");
      await client.messageMove(uids, "INBOX", { uid: true });
    });
  }
  if (msg.action === "archive") {
    // in Gmail a copy into INBOX only adds the Inbox label back
    await inFolder(client, box.archive, async () => {
      const uids = await locate(client, msg);
      if (!uids.length) throw new Error("The mail is no longer in the archive.");
      await client.messageCopy(uids, "INBOX", { uid: true });
    });
  }
  if (msg.label || msg.read) {
    await inFolder(client, "INBOX", async () => {
      const uids = await locate(client, msg);
      if (!uids.length) return;
      if (msg.label) await client.messageFlagsRemove(uids, [msg.label], { uid: true, useLabels: true });
      if (msg.read) await client.messageFlagsRemove(uids, ["\\Seen"], { uid: true });
    });
  }
}
