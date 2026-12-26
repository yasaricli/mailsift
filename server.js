import { createServer } from "node:http";
import next from "next";
import mongoose from "mongoose";
import { Server } from "socket.io";

// Lib
import { askAi } from "./lib/ai.js";
import { MONGODB_URI, PORT, SECRET_KEY } from "./lib/config.js";
import { open, seal } from "./lib/crypto.js";
import { ACTIONS, allowed, DROPS, KINDS, TAG_COLORS, TAG_PREFIX } from "./lib/kinds.js";
import { testLogin } from "./lib/mail.js";
import { Account, getSettings, Message, Rule, Settings, Tag } from "./lib/models.js";
import { accountList, applyMessages, applyRule, stopAccount, applyPending, correct, isSyncing, syncAll, syncLeft, undoMessage, wireMessages } from "./lib/sync.js";

const dev = process.argv.includes("--dev");
const app = next({ dev });

const INTERVALS = [5, 15, 30, 60];
const DAY = 86_400_000;

const settingsWire = (s) => ({
  practice: s.practice,
  intervalMin: s.intervalMin,
  actions: s.actions,
  invoiceLabel: s.invoiceLabel,
  securityLabel: s.securityLabel,
  readKinds: s.readKinds,
  ai: { url: s.ai?.url || "", model: s.ai?.model || "", hasKey: !!s.ai?.key },
});

// The "read from" choices both pickers offer: today, 7, 30 or 90 days back, or the whole inbox (1990 is before any of it).
const SINCE_CHOICES = ["0", "7", "30", "90", "all"];
const sinceFrom = (choice) => {
  const since = choice === "all" ? new Date("1990-01-01") : new Date(Date.now() - Number(choice) * DAY);
  since.setHours(0, 0, 0, 0);
  return since;
};

const tagList = async () => (await Tag.find().sort({ createdAt: 1 }).lean()).map(({ key, name, color }) => ({ key, name, color }));
// a kind is a built-in one or a tag that still exists
const kindExists = async (kind) => KINDS.includes(kind) || (String(kind).startsWith(TAG_PREFIX) && !!(await Tag.exists({ key: kind })));

const ruleList = async () =>
  (await Rule.find().sort({ createdAt: -1 }).lean()).map((r) => ({
    id: String(r._id),
    field: r.field,
    value: r.value,
    kind: r.kind,
    learned: !!r.learned,
    hits: r.hits,
  }));

async function stats() {
  const [trashed, invoices, pending, total] = await Promise.all([
    Message.countDocuments({ action: { $in: DROPS }, status: "done" }),
    Message.countDocuments({ kind: "invoice" }),
    Message.countDocuments({ status: "pending" }),
    Message.countDocuments(),
  ]);
  return { trashed, invoices, pending, total };
}

const httpUrl = (raw) => {
  try {
    const url = new URL(String(raw).trim());
    return ["http:", "https:"].includes(url.protocol) ? url.href.replace(/\/+$/, "") : "";
  } catch {
    return "";
  }
};

// Only the fields that pass are changed; the rest stay as they are.
function parseSettings(data, current, tagKeys = []) {
  const out = {};
  if (typeof data.practice === "boolean") out.practice = data.practice;
  if (INTERVALS.includes(Number(data.intervalMin))) out.intervalMin = Number(data.intervalMin);
  if (data.actions && typeof data.actions === "object") {
    out.actions = { ...current.actions };
    for (const kind of [...KINDS, ...tagKeys]) {
      const action = data.actions[kind];
      if (ACTIONS.includes(action) && allowed(kind, action)) out.actions[kind] = action;
    }
  }
  if (Array.isArray(data.readKinds)) out.readKinds = [...new Set(data.readKinds.filter((k) => KINDS.includes(k) || tagKeys.includes(k)))];
  if (typeof data.invoiceLabel === "string") out.invoiceLabel = data.invoiceLabel.trim().slice(0, 40);
  if (typeof data.securityLabel === "string") out.securityLabel = data.securityLabel.trim().slice(0, 40);
  if (data.ai) {
    const url = data.ai.url ? httpUrl(data.ai.url) : "";
    if (data.ai.url && !url) return { error: "The AI address must start with http:// or https://." };
    out.ai = { url, model: String(data.ai.model || "").trim().slice(0, 80), key: current.ai?.key };
    // a blank key keeps the stored one; clearKey takes it away
    if (data.ai.key) out.ai.key = seal(String(data.ai.key).trim(), SECRET_KEY);
    if (data.ai.clearKey) out.ai.key = undefined;
  }
  return out;
}

function wire(io) {
  const emit = (event, data) => io.emit(event, data);
  const pushMessages = (list) => list.forEach((m) => emit("message", m));
  const pushStats = async () => emit("stats", await stats());
  const sync = () => syncAll(emit).then(pushStats).catch((err) => console.error("sync failed:", err));

  io.on("connection", (socket) => {
    // replies with { error } on bad input instead of throwing into socket.io
    const on = (event, handler) =>
      socket.on(event, async (data, ack = () => {}) => {
        try {
          ack(await handler(data));
        } catch (err) {
          console.error(event, err);
          ack({ error: err.message });
        }
      });

    on("boot", async () => ({
      accounts: await accountList(),
      settings: settingsWire(await getSettings()),
      rules: await ruleList(),
      tags: await tagList(),
      stats: await stats(),
      syncing: isSyncing(),
      left: syncLeft(),
    }));

    on("feed", async ({ since } = {}) => {
      const from = new Date(Number(since) || Date.now() - 7 * DAY);
      return wireMessages(await Message.find({ date: { $gte: from } }).sort({ date: -1 }).limit(1000).lean());
    });

    // every invoice of the last 13 months; the page sums them up
    on("invoices", async () =>
      wireMessages(await Message.find({ kind: "invoice", date: { $gte: new Date(Date.now() - 400 * DAY) } }).sort({ date: -1 }).lean()),
    );

    on("account:add", async ({ email, pass, host, days } = {}) => {
      const address = String(email || "").trim().toLowerCase();
      // Google shows app passwords in groups of four
      const secret = String(pass || "").replace(/\s+/g, "");
      const server = String(host || "").trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) return { error: "Enter a valid email address." };
      if (!secret) return { error: "Enter the app password." };
      if (!/^[a-z0-9.-]+$/.test(server)) return { error: "Enter the IMAP server, for Gmail imap.gmail.com." };
      if (await Account.exists({ email: address })) return { error: "This inbox is already connected." };
      await testLogin({ email: address, host: server }, secret);
      const choice = SINCE_CHOICES.includes(String(days)) ? String(days) : "0";
      await Account.create({ email: address, host: server, pass: seal(secret, SECRET_KEY), since: sinceFrom(choice), sinceChoice: choice });
      emit("accounts", await accountList());
      sync();
      return {};
    });

    // the mails stay in the mailbox; only what Mailsift knows about them goes
    // Sets where reading starts; the next sync reads from there, mails already seen are skipped.
    on("account:since", async ({ id, days } = {}) => {
      const choice = String(days);
      if (!mongoose.isValidObjectId(id) || !SINCE_CHOICES.includes(choice)) return { error: "bad request" };
      await Account.updateOne({ _id: id }, { since: sinceFrom(choice), sinceChoice: choice, uidValidity: "", lastUid: 0 });
      emit("accounts", await accountList());
      sync();
      return {};
    });

    on("account:remove", async (id) => {
      if (!mongoose.isValidObjectId(id)) return {};
      stopAccount(id);
      await Promise.all([Account.deleteOne({ _id: id }), Message.deleteMany({ account: id })]);
      emit("accounts", await accountList());
      await pushStats();
      return {};
    });

    on("settings:save", async (data = {}) => {
      const current = await getSettings();
      const fields = parseSettings(data, current, (await tagList()).map((t) => t.key));
      if (fields.error) return fields;
      const saved = await Settings.findOneAndUpdate({ _id: current._id }, fields, { returnDocument: "after" }).lean();
      emit("settings", settingsWire(saved));
      return {};
    });

    // tries the AI with a made-up newsletter; a blank key uses the stored one
    on("ai:test", async ({ url, model, key } = {}) => {
      const current = await getSettings();
      const base = httpUrl(url);
      if (!base || !model) return { error: "Fill in the address and the model." };
      const stored = current.ai?.key && open(current.ai.key, SECRET_KEY);
      const answer = await askAi({ url: base, model, key: key || stored || "" }, {
        from: "news@example.com",
        name: "Example Weekly",
        subject: "This week: 5 links worth your time",
        text: "Hand-picked articles from this week. Unsubscribe any time.",
      });
      return { kind: answer.kind };
    });

    on("rule:add", async ({ field, value, kind } = {}) => {
      const clean = String(value || "").trim().toLowerCase().replace(/^@/, "");
      if (!["from", "domain", "subject"].includes(field)) return { error: "Pick what the rule looks at." };
      if (!clean) return { error: "Fill in what to look for." };
      if (!(await kindExists(kind))) return { error: "Pick a kind." };
      await Rule.updateOne({ field, value: clean }, { kind, learned: false }, { upsert: true });
      emit("rules", await ruleList());
      // sorting the mails already seen can take a while (each one may be moved in Gmail), so the dialog doesn't wait for it
      applyRule({ field, value: clean, kind })
        .then(pushMessages)
        .then(pushStats)
        .catch((err) => console.error("applying rule failed:", err));
      return {};
    });

    on("tag:add", async ({ name } = {}) => {
      const clean = String(name || "").trim().slice(0, 30);
      if (!clean) return { error: "Give the tag a name." };
      const found = (await tagList()).find((t) => t.name.toLocaleLowerCase("tr") === clean.toLocaleLowerCase("tr"));
      if (found) return { key: found.key };
      const slug = clean.toLocaleLowerCase("tr").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tag";
      const key = `${TAG_PREFIX}${slug}-${Date.now().toString(36)}`;
      await Tag.create({ key, name: clean, color: TAG_COLORS[(await Tag.countDocuments()) % TAG_COLORS.length] });
      emit("tags", await tagList());
      return { key };
    });

    // A removed tag takes its rules with it; its mails become "other" and its action setting goes.
    on("tag:remove", async (key) => {
      if (!String(key).startsWith(TAG_PREFIX)) return { error: "Not a tag." };
      const settings = await getSettings();
      const { [key]: _dropped, ...actions } = settings.actions || {};
      await Promise.all([
        Tag.deleteOne({ key }),
        Rule.deleteMany({ kind: key }),
        Message.updateMany({ kind: key }, { kind: "other" }),
        Settings.updateOne({ _id: settings._id }, { actions }),
      ]);
      emit("tags", await tagList());
      emit("rules", await ruleList());
      emit("settings", settingsWire(await getSettings()));
      return {};
    });

    on("rule:remove", async (id) => {
      if (mongoose.isValidObjectId(id)) await Rule.deleteOne({ _id: id });
      emit("rules", await ruleList());
      return {};
    });

    on("message:apply", async (ids) => {
      const list = (Array.isArray(ids) ? ids : [ids]).filter((id) => mongoose.isValidObjectId(id));
      pushMessages(await applyMessages(list));
      await pushStats();
      return {};
    });

    on("message:applyAll", async () => {
      const list = await applyPending();
      pushMessages(list);
      await pushStats();
      return { count: list.length };
    });

    on("message:undo", async (id) => {
      if (!mongoose.isValidObjectId(id)) return {};
      const [msg] = await undoMessage(id);
      if (msg) emit("message", msg);
      await pushStats();
      return msg?.error ? { error: msg.error } : {};
    });

    on("message:kind", async ({ id, kind, remember } = {}) => {
      if (!mongoose.isValidObjectId(id) || !(await kindExists(kind))) return { error: "Pick a kind." };
      pushMessages(await correct(id, kind, !!remember));
      emit("rules", await ruleList());
      await pushStats();
      return {};
    });

    on("invoice:edit", async ({ id, amount, currency, vendor } = {}) => {
      const value = Number(String(amount).replace(",", "."));
      if (!mongoose.isValidObjectId(id) || !(value >= 0)) return { error: "Enter an amount." };
      const msg = await Message.findOneAndUpdate(
        { _id: id, kind: "invoice" },
        { invoice: { amount: value, currency: ["TRY", "USD", "EUR", "GBP"].includes(currency) ? currency : "TRY", vendor: String(vendor || "").trim().slice(0, 60) } },
        { returnDocument: "after" },
      ).lean();
      if (msg) pushMessages(await wireMessages([msg]));
      return {};
    });

    on("sync:now", async () => {
      sync();
      return {};
    });
  });

  // checks the inboxes again after the interval in the settings
  const loop = async () => {
    await sync();
    setTimeout(loop, (await getSettings()).intervalMin * 60_000);
  };
  setTimeout(loop, 3000);
}

await mongoose.connect(MONGODB_URI);
// mails a removed account's last run saved after it was gone
await Message.deleteMany({ account: { $nin: await Account.distinct("_id") } });
await app.prepare();

const server = createServer(app.getRequestHandler());
const io = new Server(server);
wire(io);

server.listen(PORT, "0.0.0.0", () => console.log(`mailsift ready on :${PORT}`));
