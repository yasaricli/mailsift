import mongoose from "mongoose";

// Kinds
import { ACTIONS, DEFAULT_ACTIONS, DEFAULT_READ } from "./kinds.js";

const { Schema } = mongoose;

const accountSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    host: { type: String, required: true },
    port: { type: Number, default: 993 },
    pass: String, // sealed with SECRET_KEY
    since: Date, // the first sync reads the inbox from this day on
    sinceChoice: String, // the "read from" option picked last: 7, 30, 90 or all
    uidValidity: String,
    lastUid: { type: Number, default: 0 },
    syncedAt: Date,
    error: String,
    demo: Boolean, // made-up data from `npm run demo`, never synced
  },
  { timestamps: true },
);
accountSchema.index({ email: 1 }, { unique: true });

const messageSchema = new Schema(
  {
    account: { type: Schema.Types.ObjectId, ref: "Account", required: true },
    messageId: { type: String, required: true },
    uid: Number,
    uidValidity: String,
    from: String,
    name: String,
    subject: String,
    snippet: String,
    date: Date,
    kind: String, // one of KINDS or a tag key; checked where it comes in
    by: { type: String, enum: ["rule", "guess", "ai", "you"] },
    reason: String,
    action: { type: String, enum: ACTIONS },
    label: String, // the invoice label added, so undo can take it off
    read: Boolean, // marked read in Gmail, so undo can mark it unread again
    status: { type: String, enum: ["pending", "done", "undone", "failed"], default: "pending" },
    error: String,
    invoice: { vendor: String, amount: Number, currency: String },
    amountLookup: Number, // which version of the amount lookup already searched this mail
  },
  { timestamps: true },
);
messageSchema.index({ account: 1, messageId: 1 }, { unique: true });
messageSchema.index({ date: -1 });
messageSchema.index({ kind: 1, date: -1 });

const ruleSchema = new Schema(
  {
    field: { type: String, enum: ["from", "domain", "subject"], required: true },
    value: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    kind: { type: String, required: true },
    learned: Boolean, // made when you corrected a mail, not typed in
    hits: { type: Number, default: 0 },
  },
  { timestamps: true },
);
ruleSchema.index({ field: 1, value: 1 }, { unique: true });

// one document holds every setting
const settingsSchema = new Schema({
  practice: { type: Boolean, default: true },
  intervalMin: { type: Number, default: 15 },
  actions: { type: Object, default: () => ({ ...DEFAULT_ACTIONS }) },
  readKinds: { type: [String], default: () => [...DEFAULT_READ] }, // kinds marked read in Gmail
  invoiceLabel: { type: String, default: "Invoices" },
  securityLabel: { type: String, default: "Security" },
  ai: { url: String, model: String, key: String }, // key sealed with SECRET_KEY
});

export const Account = mongoose.model("Account", accountSchema);
export const Message = mongoose.model("Message", messageSchema);
export const Rule = mongoose.model("Rule", ruleSchema);
export const Settings = mongoose.model("Settings", settingsSchema);

// a kind of your own, like "Dokploy"; mails get it only from rules and get its name as a Gmail label
const tagSchema = new Schema({
  key: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  color: { type: String, required: true },
}, { timestamps: true });
export const Tag = mongoose.model("Tag", tagSchema);

// a settings document saved before a field existed gets that field's default
const SETTINGS_DEFAULTS = { securityLabel: "Security", readKinds: DEFAULT_READ };
export const getSettings = async () => ({ ...SETTINGS_DEFAULTS, ...((await Settings.findOne().lean()) || (await Settings.create({})).toObject()) });
