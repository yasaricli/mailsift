import { useState } from "react";
import { CircleAlert } from "lucide-react";

// Components
import Avatar from "@/components/Avatar";

// Hooks
import useLang from "@/hooks/useLang";

// Store
import useLiveStore from "@/store/useLiveStore";

// Utils
import { fill } from "@/i18n";
import { ask } from "@/utils/socket";
import { timeAgo } from "@/utils/shortcuts";

// Styles
import Styles from "../styles.module.scss";

// the whole inbox starts in 1990; other dates show their year only when it isn't this one
const sinceText = (since, t, lang) => {
  const date = new Date(since);
  if (date.getFullYear() < 2000) return t.settings.allMail;
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return fill(t.settings.sinceLabel, { date: date.toLocaleDateString(lang, { day: "numeric", month: "short", year }) });
};

// Connected inboxes; disconnecting asks twice.
const Accounts = () => {
  const { t, lang } = useLang();
  const accounts = useLiveStore((state) => state.accounts);
  const [armed, setArmed] = useState("");

  const remove = (id) => {
    if (armed !== id) return setArmed(id);
    setArmed("");
    ask("account:remove", id);
  };

  if (!accounts.length) return null;

  return (
    <div className={`panel ${Styles.list}`}>
      {accounts.map((a) => (
        <div key={a.id} className={Styles.account}>
          <Avatar name={a.email} address={a.email} />
          <div className={Styles.who}>
            <strong>
              {a.email} {a.demo && <em>{t.settings.demo}</em>}
            </strong>
            <span className="num">
              {a.host} · {a.since && `${sinceText(a.since, t, lang)} · `}
              {a.syncedAt ? fill(t.settings.synced, { ago: timeAgo(a.syncedAt, t) }) : t.settings.neverSynced}
            </span>
            {a.error && (
              <span className={Styles.error}>
                <CircleAlert size={13} aria-hidden="true" /> {a.error}
              </span>
            )}
          </div>
          {!a.demo && (
            <select className={Styles.since} value={a.sinceChoice} aria-label={t.settings.goBack} onChange={(e) => ask("account:since", { id: a.id, days: e.target.value === "all" ? "all" : Number(e.target.value) })}>
              <option value="">{t.settings.goBack}</option>
              {[7, 30, 90].map((days) => (
                <option key={days} value={days}>
                  {t.account.sinceOptions[days]}
                </option>
              ))}
              <option value="all">{t.settings.allMail}</option>
            </select>
          )}
          <button type="button" className={Styles.danger} data-armed={armed === a.id} onClick={() => remove(a.id)} onBlur={() => setArmed("")}>
            {armed === a.id ? t.settings.sure : t.settings.remove}
          </button>
        </div>
      ))}
    </div>
  );
};

export default Accounts;
