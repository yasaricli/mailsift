"use client";

import { useState } from "react";
import { AtSign, Globe, Text, Trash2, X } from "lucide-react";

// Components
import RuleDialog from "@/components/RuleDialog";

// Hooks
import useKinds from "@/hooks/useKinds";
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
  const [armed, setArmed] = useState("");
  const { t } = useLang();
  const { tags, name, tone } = useKinds();
  const rules = useLiveStore((state) => state.rules);
  const loaded = useLiveStore((state) => state.loaded);

  // removing a tag also drops its rules, so it asks twice
  const removeTag = (key) => {
    if (armed !== key) return setArmed(key);
    setArmed("");
    ask("tag:remove", key);
  };

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>{t.rules.title}</h1>
          <p>{t.rules.lead}</p>
        </div>
        <RuleDialog />
      </header>

      <section className={`panel ${Styles.list}`}>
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
              <span className="kind" {...tone(r.kind)}>
                {name(r.kind)}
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

      {tags.length > 0 && (
        <section className={Styles.tagList}>
          <h2>{t.rules.tags}</h2>
          <p>{t.rules.tagsLead}</p>
          <div>
            {tags.map((tag) => (
              <span key={tag.key} className="kind" {...tone(tag.key)}>
                {tag.name}
                <button type="button" onClick={() => removeTag(tag.key)} aria-label={`${t.rules.removeTag}: ${tag.name}`} title={armed === tag.key ? t.settings.sure : t.rules.removeTag} data-armed={armed === tag.key}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </section>
      )}
    </>
  );
};

export default Rules;
