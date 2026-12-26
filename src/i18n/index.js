import en from "./en";
import tr from "./tr";

export const LANGS = { en, tr };

// "{n} invoices" with { n: 3 } → "3 invoices"
export const fill = (text, values = {}) => String(text).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
