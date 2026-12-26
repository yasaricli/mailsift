"use client";

import { useEffect, useState } from "react";
import { FlaskConical } from "lucide-react";

// Partials
import MessageRow from "./partials/MessageRow";
import Sieve from "./partials/Sieve";
import Welcome from "./partials/Welcome";

// Hooks
import useKinds from "@/hooks/useKinds";
import useLang from "@/hooks/useLang";

// Store
import useLiveStore from "@/store/useLiveStore";
import usePrefsStore from "@/store/usePrefsStore";

// Utils
import { fill } from "@/i18n";
import { DROPS } from "@/lib/kinds";
import { ask } from "@/utils/socket";
import { dayLabel, startOfDay } from "@/utils/shortcuts";

// Styles
import Styles from "./styles.module.scss";

const DAY = 86_400_000;
const RANGES = { today: 0, week: 6, month: 29 };

const sinceOf = (range) => startOfDay(Date.now() - RANGES[range] * DAY).getTime();

// consecutive mails of one day under one heading
const byDay = (messages, t, lang) =>
  messages.reduce((days, m) => {
    const label = dayLabel(m.date, t, lang);
    if (days.at(-1)?.label !== label) days.push({ label, list: [] });
    days.at(-1).list.push(m);
    return days;
  }, []);

const Today = () => {
  const { t, lang } = useLang();
  const { plural } = useKinds();
  const { range, setRange, kind, setKind } = usePrefsStore();
  const { loaded, accounts, settings, messages, feedLoaded, setFeed } = useLiveStore();
  const connected = useLiveStore((state) => state.connected);
  const [busy, setBusy] = useState(false);
  const since = sinceOf(range);

  // a wider range only needs a new fetch; new mail arrives over the socket
  useEffect(() => {
    if (connected) ask("feed", { since: sinceOf("month") }).then(setFeed);
  }, [connected, setFeed]);

  if (!loaded) return null;
  if (!accounts.length) return <Welcome />;

  const inRange = messages.filter((m) => new Date(m.date).getTime() >= since);
  const shown = kind ? inRange.filter((m) => m.kind === kind) : inRange;
  const pending = inRange.filter((m) => m.status === "pending");
  // security mails are what must not be missed, so they also sit on top
  const security = kind ? [] : inRange.filter((m) => m.kind === "security");
  const counts = {
    trash: inRange.filter((m) => DROPS.includes(m.action) && m.status !== "undone").length,
    invoice: inRange.filter((m) => m.kind === "invoice").length,
  };
  counts.kept = inRange.length - counts.trash - counts.invoice;

  const applyAll = async () => {
    setBusy(true);
    await ask("message:applyAll");
    setBusy(false);
  };

  return (
    <>
      <section className={Styles.hero}>
        <div className={Styles.headline}>
          <div className="segmented">
            {Object.keys(RANGES).map((r) => (
              <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                {t.today.ranges[r]}
              </button>
            ))}
          </div>
          <h1>
            <span className="num">{inRange.length}</span> {t.today.headline[range]}
          </h1>
          <p>{fill(t.today.summary, counts)}</p>
        </div>
        <Sieve messages={inRange} kind={kind} onKind={setKind} />
      </section>

      {settings?.practice && pending.length > 0 && (
        <section className={Styles.practice}>
          <FlaskConical size={22} aria-hidden="true" />
          <div>
            <strong>{t.today.practiceTitle}</strong>
            <p>{t.today.practiceText}</p>
          </div>
          <button type="button" className="buttonQuiet" onClick={() => ask("settings:save", { practice: false })}>
            {t.today.practiceOff}
          </button>
          <button type="button" className="button" onClick={applyAll} disabled={busy}>
            {busy ? t.today.applying : fill(t.today.applyAll, { n: pending.length })}
          </button>
        </section>
      )}

      {security.length > 0 && (
        <section className={`panel ${Styles.feed} ${Styles.security}`} data-kind="security">
          <div className={Styles.day}>
            <h2>
              {t.kindsPlural.security} <span className="num">{security.length}</span>
            </h2>
            {security.map((m) => (
              <MessageRow key={m.id} message={m} />
            ))}
          </div>
        </section>
      )}

      <section className={`panel ${Styles.feed}`}>
        {!feedLoaded && <p className="empty">{t.today.loading}</p>}
        {feedLoaded && !shown.length && <p className="empty">{kind ? fill(t.today.emptyKind, { kind: plural(kind).toLowerCase() }) : t.today.empty}</p>}
        {byDay(shown, t, lang).map((day) => (
          <div key={day.label} className={Styles.day}>
            <h2>
              {day.label} <span className="num">{day.list.length}</span>
            </h2>
            {day.list.map((m) => (
              <MessageRow key={m.id} message={m} />
            ))}
          </div>
        ))}
      </section>
    </>
  );
};

export default Today;
