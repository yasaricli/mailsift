"use client";

import { AtSign, Globe, Text, Trash2 } from "lucide-react";

// Components
import RuleDialog from "@/components/RuleDialog";

// Hooks
import useLang from "@/hooks/useLang";

// Store
import useLiveStore from "@/store/useLiveStore";

// Utils
import { fill } from "@/i18n";
import { ask } from "@/utils/socket";

// Styles
import Styles from "./styles.module.scss";

const ICONS = { from: AtSign, domain: Globe, subject: Text };

const Rules = () => {
  const { t } = useLang();
  const rules = useLiveStore((state) => state.rules);
  const loaded = useLiveStore((state) => state.loaded);

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>{t.rules.title}</h1>
          <p>{t.rules.lead}</p>
        </div>
        <RuleDialog />
      </header>

      <section className="panel">
        {loaded && !rules.length && <p className="empty">{t.rules.empty}</p>}
        {rules.map((r) => {
          const Icon = ICONS[r.field];
          return (
            <div key={r.id} className={Styles.rule}>
              <span className={Styles.field}>
                <Icon size={15} aria-hidden="true" /> {t.rules.fields[r.field]}
              </span>
              <code>{r.value}</code>
              <span className={Styles.then}>{t.rules.then}</span>
              <span className="kind" data-kind={r.kind}>
                {t.kinds[r.kind]}
              </span>
              <span className={Styles.tags}>
                {r.learned && <em>{t.rules.learned}</em>}
                <small className="num">{fill(t.rules.hits, { n: r.hits })}</small>
              </span>
              <button type="button" className="buttonGhost" onClick={() => ask("rule:remove", r.id)} aria-label={t.rules.remove} title={t.rules.remove}>
                <Trash2 size={15} />
              </button>
            </div>
          );
        })}
      </section>
    </>
  );
};

export default Rules;
