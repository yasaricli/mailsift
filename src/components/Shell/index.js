"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleAlert, Monitor, Moon, RefreshCw, Sun } from "lucide-react";

// Components
import Logo from "@/components/Logo";

// Hooks
import useLang from "@/hooks/useLang";
import useLiveSync from "@/hooks/useLiveSync";
import useNow from "@/hooks/useNow";

// Store
import useLiveStore from "@/store/useLiveStore";
import usePrefsStore from "@/store/usePrefsStore";

// Utils
import { fill } from "@/i18n";
import { ask } from "@/utils/socket";
import { timeAgo } from "@/utils/shortcuts";

// Styles
import Styles from "./styles.module.scss";

const NAV = [
  ["/", "today"],
  ["/invoices", "invoices"],
  ["/rules", "rules"],
  ["/settings", "settings"],
];

// each click goes to the next one
const THEMES = {
  system: { Icon: Monitor, next: "light" },
  light: { Icon: Sun, next: "dark" },
  dark: { Icon: Moon, next: "system" },
};

const Shell = ({ children }) => {
  useLiveSync();
  const [ready, setReady] = useState(false);
  const path = usePathname();
  useNow();
  const { t, lang } = useLang();
  const { theme, setTheme, setLang } = usePrefsStore();
  const connected = useLiveStore((state) => state.connected);
  const syncing = useLiveStore((state) => state.syncing);
  const left = useLiveStore((state) => state.left);
  const accounts = useLiveStore((state) => state.accounts);
  const pending = useLiveStore((state) => state.stats.pending);
  const lastSync = accounts.map((a) => a.syncedAt).filter(Boolean).sort().at(-1);
  // a sync that stops on an error must be seen from every page, not only in the settings
  const failing = accounts.filter((a) => a.error);
  const { Icon: ThemeIcon, next } = THEMES[theme] || THEMES.system;

  // preferences live in the browser, so the page waits for them to avoid a flash of the wrong language
  useEffect(() => {
    usePrefsStore.persist.rehydrate();
    setReady(true);
  }, []);
  useEffect(() => {
    if (theme === "system") delete document.documentElement.dataset.theme;
    if (theme !== "system") document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  if (!ready) return null;

  const status = !connected ? t.sync.offline : syncing ? (left ? fill(t.sync.left, { n: left }) : t.sync.running) : lastSync ? timeAgo(lastSync, t) : t.sync.never;

  return (
    <div className="wrap">
      <header className={Styles.header}>
        <Logo />
        <nav className={Styles.nav}>
          {NAV.map(([href, key]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
              {t.nav[key]}
              {key === "today" && pending > 0 && <b className="num">{pending}</b>}
            </Link>
          ))}
        </nav>
        <div className={Styles.tools}>
          <button
            type="button"
            className={Styles.sync}
            data-state={!connected ? "off" : syncing ? "busy" : "ok"}
            onClick={() => ask("sync:now")}
            disabled={!connected || syncing || !accounts.length}
            title={t.sync.now}
          >
            <RefreshCw size={14} className={syncing ? "spin" : ""} aria-hidden="true" />
            <span>{status}</span>
          </button>
          <button type="button" className={Styles.icon} onClick={() => setLang(lang === "tr" ? "en" : "tr")} title="Language">
            {lang.toUpperCase()}
          </button>
          <button type="button" className={Styles.icon} onClick={() => setTheme(next)} title={t.theme[theme]} aria-label={t.theme[theme]}>
            <ThemeIcon size={16} aria-hidden="true" />
          </button>
        </div>
      </header>
      {failing.map((a) => (
        <Link key={a.id} href="/settings" className={Styles.alert} role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          <span>
            <strong>{a.email}</strong> {t.sync.failed}: {a.error}
          </span>
        </Link>
      ))}
      <main className={Styles.main}>{children}</main>
    </div>
  );
};

export default Shell;
