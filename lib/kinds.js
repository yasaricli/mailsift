// What a mail can be, in the order the dashboard lists them
export const KINDS = ["ad", "newsletter", "notification", "security", "invoice", "statement", "personal", "other"];

// your own tags take these colors in turn
export const TAG_COLORS = ["#14b8a6", "#f97316", "#a855f7", "#0ea5e9", "#84cc16", "#ec4899", "#eab308", "#6366f1"];
export const TAG_PREFIX = "t-";

// kinds nobody needs to open: marked read in Gmail unless changed in Settings
export const DEFAULT_READ = ["ad", "newsletter"];

export const ACTIONS = ["keep", "archive", "trash", "delete"];
// these take the mail away; "delete" skips the trash and cannot be undone
export const DROPS = ["trash", "delete"];

// invoices and security mails are never trashed or deleted: the dashboard offers keep or archive only
export const NO_TRASH = ["invoice", "security"];
export const allowed = (kind, action) => !(NO_TRASH.includes(kind) && DROPS.includes(action));

export const DEFAULT_ACTIONS = {
  ad: "trash",
  newsletter: "trash",
  notification: "keep",
  security: "keep",
  invoice: "keep",
  statement: "keep",
  personal: "keep",
  other: "keep",
};

export const actionFor = (kind, actions) => {
  const action = actions?.[kind] || DEFAULT_ACTIONS[kind] || "keep";
  return allowed(kind, action) ? action : "keep";
};
