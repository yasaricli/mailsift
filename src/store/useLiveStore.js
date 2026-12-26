import { create } from "zustand";

const byDate = (a, b) => new Date(b.date) - new Date(a.date);
const upsert = (list, m) => (list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [m, ...list].sort(byDate));

// Everything the server knows, kept live over socket.io (see useLiveSync).
const useLiveStore = create((set) => ({
  connected: false,
  loaded: false,
  accounts: [],
  settings: undefined,
  rules: [],
  tags: [],
  stats: { trashed: 0, invoices: 0, pending: 0, total: 0 },
  syncing: false,
  left: 0,
  syncedAt: 0,
  messages: [],
  feedLoaded: false,
  invoices: [],
  invoicesLoaded: false,

  boot: (data) => set({ ...data, loaded: true }),
  setConnected: (connected) => set({ connected }),
  setAccounts: (accounts) => set({ accounts }),
  setSettings: (settings) => set({ settings }),
  setRules: (rules) => set({ rules }),
  setTags: (tags) => set({ tags }),
  setStats: (stats) => set({ stats }),
  setSync: ({ running, at, left }) => set((state) => ({ syncing: running, left: running ? left || 0 : 0, syncedAt: at || state.syncedAt })),
  setFeed: (messages) => set({ messages, feedLoaded: true }),
  setInvoices: (invoices) => set({ invoices, invoicesLoaded: true }),

  // one mail changed or arrived: update it wherever it is shown
  putMessage: (m) =>
    set((state) => ({
      messages: upsert(state.messages, m),
      invoices: m.kind === "invoice" ? upsert(state.invoices, m) : state.invoices.filter((x) => x.id !== m.id),
    })),
}));

export default useLiveStore;
