"use client";

import { useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

// Hooks
import useKinds from "@/hooks/useKinds";
import useLang from "@/hooks/useLang";

// Utils
import { ask } from "@/utils/socket";

// Styles
import Styles from "@/styles/dialog.module.scss";

const EMPTY = { field: "domain", value: "", kind: "ad" };

// A trigger button and the dialog that adds a rule.
const RuleDialog = () => {
  const dialog = useRef();
  const titleId = useId();
  const { t } = useLang();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [tagName, setTagName] = useState("");
  const { kinds, name, tone } = useKinds();

  // a new tag is made on the spot and picked for this rule
  const addTag = async () => {
    if (!tagName.trim()) return;
    const res = await ask("tag:add", { name: tagName });
    if (res?.error) return setError(res.error);
    setTagName("");
    setForm((f) => ({ ...f, kind: res.key }));
  };

  const open = () => {
    setForm(EMPTY);
    setError("");
    setTagName("");
    dialog.current.showModal();
  };

  const submit = async (e) => {
    e.preventDefault();
    const res = await ask("rule:add", form);
    setError(res?.error || "");
    if (!res?.error) dialog.current.close();
  };

  return (
    <>
      <button type="button" className="button" onClick={open}>
        <Plus size={16} aria-hidden="true" /> {t.rules.add}
      </button>

      <dialog ref={dialog} className={Styles.dialog} aria-labelledby={titleId} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <form className={Styles.sheet} onSubmit={submit}>
          <header className={Styles.head}>
            <div>
              <h2 id={titleId}>{t.rules.dialogTitle}</h2>
              <p>{t.rules.dialogText}</p>
            </div>
            <button type="button" className={Styles.close} onClick={() => dialog.current.close()} aria-label="Close">
              <X size={16} />
            </button>
          </header>

          <div className={Styles.field}>
            <span>{t.rules.look}</span>
            <div className="segmented">
              {Object.entries(t.rules.fields).map(([field, label]) => (
                <button key={field} type="button" aria-pressed={form.field === field} onClick={() => setForm({ ...form, field })}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className={Styles.field}>
            <span>{t.rules.value}</span>
            <input className={Styles.mono} required autoFocus placeholder={t.rules.placeholders[form.field]} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
          </label>

          <div className={Styles.field}>
            <span>{t.rules.kind}</span>
            <div className={Styles.kinds}>
              {kinds.map((kind) => (
                <button key={kind} type="button" className="kind" {...tone(kind)} aria-pressed={form.kind === kind} onClick={() => setForm({ ...form, kind })}>
                  {name(kind)}
                </button>
              ))}
            </div>
            <div className={Styles.newTag}>
              <input
                placeholder={t.rules.newTag}
                maxLength={30}
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
                aria-label={t.rules.newTag}
              />
              <button type="button" className="buttonQuiet" onClick={addTag} disabled={!tagName.trim()}>
                <Plus size={14} aria-hidden="true" /> {t.rules.addTag}
              </button>
            </div>
          </div>

          <footer className={Styles.foot}>
            {error ? <p className={Styles.error}>{error}</p> : <p />}
            <button className="button">{t.rules.save}</button>
          </footer>
        </form>
      </dialog>
    </>
  );
};

export default RuleDialog;
