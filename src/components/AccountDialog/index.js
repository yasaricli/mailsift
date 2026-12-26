"use client";

import { useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

// Hooks
import useLang from "@/hooks/useLang";

// Utils
import { ask } from "@/utils/socket";

// Styles
import Styles from "@/styles/dialog.module.scss";

const EMPTY = { email: "", pass: "", host: "imap.gmail.com", days: "7" };

// A trigger button and the dialog that connects an inbox with an app password.
const AccountDialog = ({ primary }) => {
  const dialog = useRef();
  const titleId = useId();
  const { t } = useLang();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const open = () => {
    setForm(EMPTY);
    setError("");
    dialog.current.showModal();
  };

  // a Gmail address fills in Gmail's server; anything else is left to type
  const setEmail = (e) => {
    const email = e.target.value;
    const domain = email.split("@")[1] || "";
    setForm({ ...form, email, host: /^(gmail|googlemail)\.com$/.test(domain) || !domain ? "imap.gmail.com" : form.host });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const res = await ask("account:add", form);
    setBusy(false);
    setError(res?.error || "");
    if (!res?.error) dialog.current.close();
  };

  return (
    <>
      <button type="button" className={primary ? "button" : "buttonQuiet"} onClick={open}>
        <Plus size={16} aria-hidden="true" /> {t.welcome.connect}
      </button>

      <dialog ref={dialog} className={Styles.dialog} aria-labelledby={titleId} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <form className={Styles.sheet} onSubmit={submit}>
          <header className={Styles.head}>
            <div>
              <h2 id={titleId}>{t.account.title}</h2>
              <p>{t.account.text}</p>
            </div>
            <button type="button" className={Styles.close} onClick={() => dialog.current.close()} aria-label={t.account.cancel}>
              <X size={16} />
            </button>
          </header>

          <label className={Styles.field}>
            <span>{t.account.email}</span>
            <input type="email" required autoFocus autoComplete="off" placeholder="you@gmail.com" value={form.email} onChange={setEmail} />
          </label>

          <label className={Styles.field}>
            <span>{t.account.pass}</span>
            <input className={Styles.mono} type="password" required autoComplete="new-password" placeholder="abcd efgh ijkl mnop" value={form.pass} onChange={set("pass")} />
          </label>

          <div className={Styles.row}>
            <label className={Styles.field}>
              <span>{t.account.host}</span>
              <input className={Styles.mono} required value={form.host} onChange={set("host")} />
            </label>
            <label className={Styles.field}>
              <span>{t.account.since}</span>
              <select value={form.days} onChange={set("days")}>
                {Object.entries(t.account.sinceOptions).map(([days, label]) => (
                  <option key={days} value={days}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <footer className={Styles.foot}>
            {error ? <p className={Styles.error}>{error}</p> : <p>{t.account.note}</p>}
            <button type="button" className="buttonQuiet" onClick={() => dialog.current.close()}>
              {t.account.cancel}
            </button>
            <button className="button" disabled={busy}>
              {busy ? t.account.busy : t.account.submit}
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
};

export default AccountDialog;
