import { create } from "zustand";
import { persist } from "zustand/middleware";

// Per-browser preferences. Hydration is manual (usePrefsStore.persist.rehydrate)
// so the server render and the first client render match.
const usePrefsStore = create(
  persist(
    (set) => ({
      theme: "system",
      lang: "",
      range: "today",
      kind: "",
      currency: "",

      setTheme: (theme) => set({ theme }),
      setLang: (lang) => set({ lang }),
      setRange: (range) => set({ range }),
      setKind: (kind) => set({ kind }),
      setCurrency: (currency) => set({ currency }),
    }),
    { name: "mailsift.prefs", skipHydration: true },
  ),
);

export default usePrefsStore;
