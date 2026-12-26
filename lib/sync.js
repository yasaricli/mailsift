// Config
import { SECRET_KEY } from "./config.js";

// Lib
import { askAi } from "./ai.js";
import { findAmount, hasAmount } from "./amount.js";
import { classify, domainOf, matchRule } from "./classify.js";
import { open } from "./crypto.js";
import { actionFor } from "./kinds.js";
import { amountFromSource } from "./lookup.js";
import { apply, connect, fetchNew, folders, fullSource, PER_RUN, undo } from "./mail.js";
import { Account, getSettings, Message, Rule, Tag } from "./models.js";

export const toWire = (m, email) => ({
  id: String(m._id),
  account: email,
  from: m.from,
  name: m.name,
  subject: m.subject,
  snippet: m.snippet,
  date: m.date,
  kind: m.kind,
  by: m.by,
  reason: m.reason,
  action: m.action,
  label: m.label,
  status: m.status,
  error: m.error,
  invoice: m.invoice,
});

const emails = async () => new Map((await Account.find({}, "email").lean()).map((a) => [String(a._id), a.email]));

export const wireMessages = async (messages) => {
  const byId = await emails();
  return messages.map((m) => toWire(m, byId.get(String(m.account))));
};

// the open sessions by account, so removing an account can cut its running work off
const sessions = new Map();
const gone = new Set();

// One signed-in session for a run of work on one account
async function withClient(account, run) {
  const id = String(account._id);
  const client = connect(account);
  await client.connect();
  sessions.set(id, client);
  try {
    return await run(client, await folders(client));
  } finally {
    sessions.delete(id);
    await client.logout().catch(() => {});
  }
}

// Stops everything running for a removed account: its session closes, its loops end.
export function stopAccount(id) {
  gone.add(String(id));
  sessions.get(String(id))?.close();
}

const aiOf = (settings) =>
  settings.ai?.url && settings.ai?.model
    ? { url: settings.ai.url, model: settings.ai.model, key: settings.ai.key ? open(settings.ai.key, SECRET_KEY) : "" }
    : undefined;

// What the action and label are for a kind under the current settings
const plan = (kind, settings, tags = []) => {
  const action = actionFor(kind, settings.actions);
  const label = { invoice: settings.invoiceLabel, security: settings.securityLabel }[kind] || tags.find((t) => t.key === kind)?.name || undefined;
  const read = action !== "delete" && (settings.readKinds || []).includes(kind);
  return { action, label, read };
};

const needsWork = (m) => m.action !== "keep" || !!m.label || !!m.read;

async function act(client, box, msg) {
  try {
    await apply(client, box, msg);
    return { status: "done", error: "" };
  } catch (err) {
    return { status: "failed", error: err.message };
  }
}

// The mail text had no total: open its PDF or its invoice link
async function lookAmount(client, msg) {
  try {
    const source = await fullSource(client, msg);
    return (source && (await amountFromSource(source))) || {};
  } catch {
    return {};
  }
}

// raise when the lookup learns something new, so old invoices without an amount get searched again
const AMOUNT_LOOKUP = 2;

// Invoices saved before the lookup existed, or while it failed, get one more try
async function backfill(client, account, emit) {
  const missing = await Message.find({ account: account._id, kind: "invoice", "invoice.amount": { $exists: false }, amountLookup: { $not: { $gte: AMOUNT_LOOKUP } } }).limit(PER_RUN);
  for (const msg of missing) {
    if (gone.has(String(account._id))) return;
    const found = await lookAmount(client, msg);
    msg.amountLookup = AMOUNT_LOOKUP;
    if (hasAmount(found)) msg.invoice = { ...msg.invoice?.toObject?.(), ...found };
    await msg.save();
    if (hasAmount(found)) emit("message", toWire(msg, account.email));
  }
}

async function sift(client, box, account, mail, { settings, rules, ai, tags }) {
  if (gone.has(String(account._id))) return;
  if (await Message.exists({ account: account._id, messageId: mail.messageId })) return;
  const decision = await classify(mail, { rules, ask: ai && ((m) => askAi(ai, m)) });
  if (decision.rule) await Rule.updateOne({ _id: decision.rule._id }, { $inc: { hits: 1 } });
  const { action, label, read } = plan(decision.kind, settings, tags);
  const invoice =
    decision.kind === "invoice"
      ? { vendor: decision.invoice?.vendor || mail.name || domainOf(mail.from), ...(hasAmount(decision.invoice) ? decision.invoice : findAmount(`${mail.subject} ${mail.text}`)) }
      : undefined;

  if (invoice && !hasAmount(invoice)) Object.assign(invoice, await lookAmount(client, { messageId: mail.messageId, uid: mail.uid, uidValidity: String(client.mailbox?.uidValidity || account.uidValidity) }));

  const msg = {
    account: account._id,
    messageId: mail.messageId,
    uid: mail.uid,
    uidValidity: String(client.mailbox?.uidValidity || account.uidValidity),
    from: mail.from,
    name: mail.name,
    subject: mail.subject,
    snippet: mail.text.slice(0, 240),
    date: mail.date,
    kind: decision.kind,
    by: decision.by,
    reason: decision.reason,
    action,
    label,
    read,
    invoice,
    status: needsWork({ action, label, read }) ? "pending" : "done",
    amountLookup: decision.kind === "invoice" ? AMOUNT_LOOKUP : 0,
  };
  if (msg.status === "pending" && !settings.practice) Object.assign(msg, await act(client, box, msg));
  // removed while the AI or a link was being waited on
  if (gone.has(String(account._id))) return;
  return Message.create(msg);
}

async function syncAccount(account, emit) {
  const [settings, rules] = await Promise.all([getSettings(), Rule.find().sort({ createdAt: -1 }).lean()]);
  const ctx = { settings, rules, ai: aiOf(settings), tags: await Tag.find().lean() };
  await withClient(account, async (client, box) => {
    for (;;) {
      if (gone.has(String(account._id))) return;
      const { mails, uidValidity, lastUid, left: waiting } = await fetchNew(client, account);
      // a long first read shows how many mails are still waiting, so it doesn't look stuck
      left = waiting + mails.length;
      emit("sync", { running: true, left });
      for (const mail of mails) {
        const msg = await sift(client, box, account, mail, ctx);
        if (msg) emit("message", toWire(msg, account.email));
      }
      Object.assign(account, { uidValidity, lastUid });
      await Account.updateOne({ _id: account._id }, { uidValidity, lastUid, syncedAt: new Date(), error: "" });
      if (mails.length < PER_RUN) break;
    }
    await backfill(client, account, emit);
  });
}

let running = false;
let left = 0;

// Reads every account once; a second call while one runs does nothing.
export async function syncAll(emit) {
  if (running) return;
  running = true;
  emit("sync", { running: true });
  try {
    for (const account of await Account.find({ demo: { $ne: true } }).lean()) {
      if (gone.has(String(account._id))) continue;
      try {
        await syncAccount(account, emit);
      } catch (err) {
        await Account.updateOne({ _id: account._id }, { error: err.message, syncedAt: new Date() });
      }
    }
  } finally {
    running = false;
    emit("sync", { running: false, at: Date.now() });
    emit("accounts", await accountList());
  }
}

export const isSyncing = () => running;
// how many mails the running sync still has to read, for a page opened mid-run
export const syncLeft = () => (running ? left : 0);

export const accountList = async () =>
  (await Account.find().sort({ createdAt: 1 }).lean()).map((a) => ({
    id: String(a._id),
    email: a.email,
    host: a.host,
    since: a.since,
    sinceChoice: a.sinceChoice || "",
    syncedAt: a.syncedAt,
    error: a.error,
    demo: !!a.demo,
  }));

// Runs `work` for each message, grouped so every account signs in once
async function onMessages(messages, work) {
  const byAccount = Map.groupBy(messages, (m) => String(m.account));
  const out = [];
  for (const [id, list] of byAccount) {
    const account = await Account.findById(id).lean();
    if (!account || account.demo) {
      // demo mail has no server: pretend it worked so the screens can be tried out
      for (const m of list) out.push(await Message.findByIdAndUpdate(m._id, await work(null, null, m), { returnDocument: "after" }).lean());
      continue;
    }
    await withClient(account, async (client, box) => {
      for (const m of list) out.push(await Message.findByIdAndUpdate(m._id, await work(client, box, m), { returnDocument: "after" }).lean());
    });
  }
  return wireMessages(out);
}

const doApply = async (client, box, m) => (client ? act(client, box, m) : { status: "done", error: "" });

export const applyMessages = async (ids) =>
  onMessages(await Message.find({ _id: { $in: ids }, status: { $in: ["pending", "failed"] } }).lean(), doApply);

export const applyPending = async () => onMessages(await Message.find({ status: { $in: ["pending"] } }).lean(), doApply);

export const undoMessage = async (id) =>
  onMessages(await Message.find({ _id: id, status: "done" }).lean(), async (client, box, m) => {
    if (!client) return { status: "undone", error: "" };
    try {
      await undo(client, box, m);
      return { status: "undone", error: "" };
    } catch (err) {
      return { error: err.message };
    }
  });

// You said what a mail really is: undo what was done, decide again, and remember the sender if asked.
export async function correct(id, kind, remember, by = "you", reason = "you corrected it") {
  const before = await Message.findById(id).lean();
  if (!before) return [];
  if (before.status === "done" && needsWork(before)) await undoMessage(id);
  const settings = await getSettings();
  const { action, label, read } = plan(kind, settings, await Tag.find().lean());
  const invoice = kind === "invoice" ? before.invoice || { vendor: before.name || domainOf(before.from), ...findAmount(`${before.subject} ${before.snippet}`) } : undefined;
  await Message.updateOne(
    { _id: id },
    { kind, by, reason, action, label, read, invoice, status: needsWork({ action, label, read }) ? "pending" : "done", error: "" },
  );
  if (remember && before.from) {
    await Rule.updateOne({ field: "from", value: before.from }, { kind, learned: true }, { upsert: true });
  }
  const after = await Message.findById(id).lean();
  if (after.status === "pending" && !settings.practice) return applyMessages([id]);
  return wireMessages([after]);
}

// A new rule also sorts the mails already seen that it fits; what you set by hand stays.
export async function applyRule(rule) {
  const seen = await Message.find({ by: { $ne: "you" }, kind: { $ne: rule.kind } }, { from: 1, subject: 1 }).lean();
  const fits = seen.filter((m) => matchRule([rule], m));
  const out = [];
  for (const m of fits) out.push(...(await correct(m._id, rule.kind, false, "rule", `${rule.field} is ${rule.value}`)));
  return out;
}
