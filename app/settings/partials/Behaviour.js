import { useEffect, useState } from "react";

// Hooks
import useKinds from "@/hooks/useKinds";
import useLang from "@/hooks/useLang";

// Utils
import { fill } from "@/i18n";
import { ACTIONS, actionFor, allowed } from "@/lib/kinds";
import { ask } from "@/utils/socket";

// Styles
import Styles from "../styles.module.scss";

const INTERVALS = [5, 15, 30, 60];

// Practice mode, how often to check and what to do with each kind. Each change saves right away.
const Behaviour = ({ settings }) => {
  const { t } = useLang();
  const { kinds, plural, tone } = useKinds();

  const toggleRead = (kind) => {
    const on = settings.readKinds.includes(kind);
    save({ readKinds: on ? settings.readKinds.filter((k) => k !== kind) : [...settings.readKinds, kind] });
  };
  const [label, setLabel] = useState(settings.invoiceLabel);
  const [securityLabel, setSecurityLabel] = useState(settings.securityLabel);
  const save = (fields) => ask("settings:save", fields);

  useEffect(() => setLabel(settings.invoiceLabel), [settings.invoiceLabel]);
  useEffect(() => setSecurityLabel(settings.securityLabel), [settings.securityLabel]);

  return (
    <div className={`panel ${Styles.list}`}>
      <div className={Styles.setting}>
        <div>
          <strong>{t.settings.practice}</strong>
          <p>{t.settings.practiceText}</p>
        </div>
        <button type="button" role="switch" aria-checked={settings.practice} className={Styles.switch} onClick={() => save({ practice: !settings.practice })} aria-label={t.settings.practice}>
          <i />
        </button>
      </div>

      <div className={Styles.setting}>
        <div>
          <strong>{t.settings.interval}</strong>
        </div>
        <div className="segmented">
          {INTERVALS.map((n) => (
            <button key={n} type="button" aria-pressed={settings.intervalMin === n} onClick={() => save({ intervalMin: n })}>
              {fill(t.settings.minutes, { n })}
            </button>
          ))}
        </div>
      </div>

      <div className={Styles.setting} data-stack="true">
        <div>
          <strong>{t.settings.perKind}</strong>
          <p>{t.settings.perKindLead}</p>
        </div>
        <div className={Styles.kinds}>
          {kinds.map((kind) => (
            <div key={kind}>
              <span className="kind" {...tone(kind)}>
                {plural(kind)}
              </span>
              <div className="segmented">
                {ACTIONS.map((action) => (
                  <button
                    key={action}
                    type="button"
                    aria-pressed={actionFor(kind, settings.actions) === action}
                    disabled={!allowed(kind, action)}
                    onClick={() => save({ actions: { [kind]: action } })}
                  >
                    {t.actions[action]}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={Styles.setting}>
        <div>
          <strong>{t.settings.label}</strong>
          <p>{t.settings.labelText}</p>
        </div>
        <input className={Styles.input} value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} onBlur={() => label !== settings.invoiceLabel && save({ invoiceLabel: label })} />
      </div>

      <div className={Styles.setting}>
        <div>
          <strong>{t.settings.markRead}</strong>
          <p>{t.settings.markReadText}</p>
        </div>
        <div className={Styles.readKinds}>
          {kinds.map((kind) => (
            <button key={kind} type="button" className="kind" {...tone(kind)} aria-pressed={settings.readKinds.includes(kind)} onClick={() => toggleRead(kind)}>
              {plural(kind)}
            </button>
          ))}
        </div>
      </div>

      <div className={Styles.setting}>
        <div>
          <strong>{t.settings.securityLabel}</strong>
          <p>{t.settings.securityLabelText}</p>
        </div>
        <input className={Styles.input} value={securityLabel} maxLength={40} onChange={(e) => setSecurityLabel(e.target.value)} onBlur={() => securityLabel !== settings.securityLabel && save({ securityLabel })} />
      </div>
    </div>
  );
};

export default Behaviour;
