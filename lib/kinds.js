// What a mail can be, in the order the dashboard lists them
export const KINDS = ["ad", "newsletter", "notification", "invoice", "personal", "other"];

export const ACTIONS = ["keep", "archive", "trash"];

// invoices are never trashed: the dashboard offers keep or archive only
export const DEFAULT_ACTIONS = {
  ad: "trash",
  newsletter: "trash",
  notification: "keep",
  invoice: "keep",
  personal: "keep",
  other: "keep",
};

export const actionFor = (kind, actions) => {
  const action = actions?.[kind] || DEFAULT_ACTIONS[kind] || "keep";
  return kind === "invoice" && action === "trash" ? "keep" : action;
};
