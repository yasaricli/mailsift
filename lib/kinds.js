// What a mail can be, in the order the dashboard lists them
export const KINDS = ["ad", "newsletter", "notification", "invoice", "statement", "personal", "other"];

export const ACTIONS = ["keep", "archive", "trash", "delete"];
// these take the mail away; "delete" skips the trash and cannot be undone
export const DROPS = ["trash", "delete"];

// invoices are never trashed or deleted: the dashboard offers keep or archive only
export const NO_TRASH = ["invoice"];
export const allowed = (kind, action) => !(NO_TRASH.includes(kind) && DROPS.includes(action));

export const DEFAULT_ACTIONS = {
  ad: "trash",
  newsletter: "trash",
  notification: "keep",
  invoice: "keep",
  statement: "keep",
  personal: "keep",
  other: "keep",
};

export const actionFor = (kind, actions) => {
  const action = actions?.[kind] || DEFAULT_ACTIONS[kind] || "keep";
  return allowed(kind, action) ? action : "keep";
};
