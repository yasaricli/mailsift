// Fills the dashboard with made-up mail so it can be tried without a real inbox: npm run demo
import mongoose from "mongoose";

// Lib
import { MONGODB_URI } from "./config.js";
import { Account, Message, Rule, Settings } from "./models.js";

const DAY = 86_400_000;
const EMAIL = "demo@mailsift.example";

const SENDERS = {
  ad: [
    ["Northwind Outlet", "deals@northwind-outlet.example", ["Winter sale: up to 60% off everything", "Last call: free shipping ends tonight", "Your cart misses you 🛒", "Members get early access tomorrow"]],
    ["Pinecone Coffee", "hello@pinecone.example", ["Two for one on all beans this weekend", "A new roast just landed"]],
    ["Lumen Bank", "campaign@lumenbank.example", ["Pre-approved: a 50.000 TL loan in minutes", "Earn 3x points on travel this month"]],
    ["Orbit Mobile", "offers@orbitmobile.example", ["Upgrade to 5G for the same price", "Extra 20 GB on us"]],
  ],
  newsletter: [
    ["The Weekly Stack", "digest@weeklystack.example", ["Issue #212: queues, caches and other lies", "Issue #213: the boring database wins again"]],
    ["Design Notes", "notes@designnotes.example", ["Typography that ages well", "Seven dashboards we liked this month"]],
    ["SEO Monthly", "news@seomonthly.example", ["Core updates explained in five minutes", "Ten link-building myths"]],
  ],
  notification: [
    ["Deploybot", "noreply@deploybot.example", ["Build #1842 succeeded on main", "Backup finished: 2.4 GB", "Build #1843 failed on develop"]],
    ["Parcelpoint", "no-reply@parcelpoint.example", ["Your package is out for delivery", "Delivered: left at the front door"]],
    ["Accounts", "security@accounts.example", ["New sign-in from a Mac in Istanbul", "Your password was changed"]],
  ],
  personal: [
    ["Ayşe Kaya", "ayse.kaya@example.com", ["Saturday dinner?", "The photos from the trip"]],
    ["Mert Demir", "mert@studio.example", ["Contract draft for next week", "Can we move the call to 4?"]],
    ["Elif Şahin", "elif.sahin@example.com", ["Quick question about the app"]],
  ],
};

// vendor, address, monthly amount, currency
const BILLS = [
  ["Kite Fiber", "billing@kitefiber.example", 449.9, "TRY"],
  ["Orbit Mobile", "invoice@orbitmobile.example", 329, "TRY"],
  ["Nimbus Cloud", "receipts@nimbuscloud.example", 20, "USD"],
  ["Cityline Electric", "e-fatura@cityline.example", 612.4, "TRY"],
  ["Sonora Music", "receipts@sonora.example", 99.99, "TRY"],
];

const pick = (list, i) => list[i % list.length];
const SNIPPETS = {
  ad: "Don't miss out. Prices this low only come once a year, and only for the next 48 hours. Shop now and save on…",
  newsletter: "This week we look at what actually happened when three teams swapped their stack. Plus links, jobs and one good chart…",
  notification: "This is an automatic message. You get it because notifications are on for your account. No action is needed…",
  personal: "Hey! Hope you're doing well. I wanted to ask you something before the weekend, do you have a minute later today…",
};
const REASONS = { ad: "Gmail files it under Promotions", newsletter: "has an unsubscribe link", notification: "sent by a no-reply address", personal: "no list or robot signals" };

await mongoose.connect(MONGODB_URI);
const old = await Account.findOne({ email: EMAIL });
if (old) await Message.deleteMany({ account: old._id });
await Account.deleteOne({ email: EMAIL });
const account = await Account.create({ email: EMAIL, host: "imap.example", demo: true, syncedAt: new Date(), since: new Date(Date.now() - 30 * DAY) });

const docs = [];
const actionOf = { ad: "trash", newsletter: "trash", notification: "keep", personal: "keep" };
let n = 0;
// about 7 mails a day for 30 days; today's are still waiting for a yes in practice mode
for (let day = 0; day < 30; day++) {
  const count = day === 0 ? 14 : 5 + (day % 4);
  for (let i = 0; i < count; i++) {
    n++;
    const kind = pick(["ad", "ad", "newsletter", "notification", "ad", "personal", "notification", "newsletter"], n);
    const [name, from, subjects] = pick(SENDERS[kind], n * 7 + day);
    const date = new Date(Date.now() - day * DAY - ((i * 97) % 600) * 60_000 - 5 * 60_000);
    const action = actionOf[kind];
    docs.push({
      account: account._id,
      messageId: `<demo-${n}@mailsift.example>`,
      from, name, kind, action, date,
      subject: pick(subjects, n + day),
      snippet: SNIPPETS[kind],
      by: from.includes("northwind") ? "rule" : kind === "newsletter" && n % 3 === 0 ? "ai" : "guess",
      reason: from.includes("northwind") ? "domain is northwind-outlet.example" : REASONS[kind],
      status: action === "keep" ? "done" : day === 0 ? "pending" : "done",
    });
  }
}
// a year of monthly bills, plus the odd one-off receipt
for (let month = 0; month < 12; month++) {
  BILLS.forEach(([vendor, from, amount, currency], b) => {
    if (vendor === "Sonora Music" && month > 5) return;
    const date = new Date(new Date().getFullYear(), new Date().getMonth() - month, 3 + b * 4, 9 + b, 12);
    if (date > new Date()) return;
    const wobble = vendor === "Cityline Electric" ? 1 + Math.sin(month * 1.3) * 0.35 : 1;
    docs.push({
      account: account._id,
      messageId: `<demo-bill-${month}-${b}@mailsift.example>`,
      from, name: vendor, kind: "invoice", action: "keep", label: "Invoices", date,
      subject: currency === "USD" ? `Your receipt from ${vendor}` : `${vendor} e-Arşiv Faturanız`,
      snippet: `Invoice total: ${amount} ${currency}. Thank you for your payment.`,
      by: "guess", reason: "invoice word in the subject", status: month === 0 && b === 0 ? "pending" : "done",
      invoice: { vendor, amount: Math.round(amount * wobble * 100) / 100, currency },
    });
  });
}
docs.push({
  account: account._id, messageId: "<demo-oneoff@mailsift.example>", from: "orders@bookbarn.example", name: "Bookbarn",
  kind: "invoice", action: "keep", label: "Invoices", date: new Date(Date.now() - 9 * DAY), subject: "Receipt for order #40213",
  snippet: "Order total 864,50 TL", by: "ai", reason: "a receipt for an order", status: "done", invoice: { vendor: "Bookbarn", amount: 864.5, currency: "TRY" },
});

await Message.insertMany(docs);
await Rule.updateOne({ field: "domain", value: "northwind-outlet.example" }, { kind: "ad", learned: true, hits: 41 }, { upsert: true });
await Rule.updateOne({ field: "from", value: "mert@studio.example" }, { kind: "personal", learned: true, hits: 6 }, { upsert: true });
await Rule.updateOne({ field: "subject", value: "weekly digest" }, { kind: "newsletter", learned: false, hits: 12 }, { upsert: true });
await Settings.updateOne({}, { $setOnInsert: { practice: true } }, { upsert: true });

console.log(`demo ready: ${docs.length} made-up mails in ${EMAIL}`);
await mongoose.disconnect();
