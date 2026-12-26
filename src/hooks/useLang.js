// Store
import usePrefsStore from "@/store/usePrefsStore";

// Utils
import { LANGS } from "@/i18n";

// The chosen language, else the browser's when it is one we have, else English.
const useLang = () => {
  const chosen = usePrefsStore((state) => state.lang);
  const browser = typeof navigator !== "undefined" ? navigator.language.slice(0, 2) : "en";
  const lang = LANGS[chosen] ? chosen : LANGS[browser] ? browser : "en";
  return { lang, t: LANGS[lang] };
};

export default useLang;
