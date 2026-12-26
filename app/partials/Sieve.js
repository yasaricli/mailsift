// Hooks
import useLang from "@/hooks/useLang";

// Utils
import { KINDS } from "@/lib/kinds";

// Styles
import Styles from "../styles.module.scss";

// How the mails split by kind: one bar, and a legend that filters the list.
const Sieve = ({ messages, kind, onKind }) => {
  const { t } = useLang();
  const total = messages.length || 1;
  const counts = KINDS.map((k) => [k, messages.filter((m) => m.kind === k).length]);

  return (
    <div className={`panel ${Styles.sieve}`}>
      <div className={Styles.bar} aria-hidden="true">
        {counts.map(([k, n]) => n > 0 && <i key={k} data-kind={k} data-dim={!!kind && kind !== k} style={{ flexGrow: n }} />)}
        {!messages.length && <i data-kind="other" style={{ flexGrow: 1, opacity: 0.25 }} />}
      </div>
      <div className={Styles.legend}>
        <button type="button" aria-pressed={!kind} onClick={() => onKind("")}>
          <span>{t.today.all}</span>
          <b className="num">{messages.length}</b>
        </button>
        {counts.map(([k, n]) => (
          <button key={k} type="button" data-kind={k} aria-pressed={kind === k} onClick={() => onKind(kind === k ? "" : k)}>
            <span>
              <i /> {t.kindsPlural[k]}
            </span>
            <b className="num">
              {n}
              <small>{Math.round((n / total) * 100)}%</small>
            </b>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Sieve;
