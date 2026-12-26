import { useEffect, useRef, useState } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";

// Components
import Avatar from "@/components/Avatar";

// Hooks
import useLang from "@/hooks/useLang";

// Utils
import { hasAmount } from "@/lib/amount";
import { KINDS } from "@/lib/kinds";
import { ask } from "@/utils/socket";
import { clock, money } from "@/utils/shortcuts";

// Styles
import Styles from "../styles.module.scss";

// what happened, or will happen, to the mail
const statusText = (m, t) => {
  if (m.status === "failed") return t.failed;
  if (m.status === "undone") return t.undone;
  const step = m.action === "keep" && m.label ? "label" : m.action;
  return (m.status === "pending" ? t.pending : t.done)[step];
};

// One mail: who sent it, what it is, and what Mailsift did. The kind opens a menu to correct it.
const MessageRow = ({ message: m }) => {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const menu = useRef();
  const hasWork = m.action !== "keep" || !!m.label;
  const canApply = (m.status === "pending" || m.status === "failed") && hasWork;
  const canUndo = m.status === "done" && hasWork && m.action !== "delete";

  useEffect(() => {
    if (!open) return;
    const close = (e) => !menu.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const run = async (event, data) => {
    setBusy(true);
    await ask(event, data);
    setBusy(false);
  };

  const pick = (kind) => {
    setOpen(false);
    if (kind !== m.kind) run("message:kind", { id: m.id, kind, remember });
  };

  return (
    <article className={Styles.row} data-status={m.status} data-action={m.action}>
      <Avatar name={m.name} address={m.from} />
      <div className={Styles.body}>
        <header>
          <strong>{m.name || m.from}</strong>
          <span>{m.from}</span>
        </header>
        <p className={Styles.subject}>{m.subject || "—"}</p>
        <p className={Styles.snippet}>{m.snippet}</p>
      </div>
      <div className={Styles.meta}>
        <div className={Styles.kindWrap} ref={menu}>
          <button type="button" className="kind" data-kind={m.kind} onClick={() => setOpen(!open)} aria-expanded={open} title={`${t.by[m.by] || ""}: ${m.reason || ""}`}>
            {t.kinds[m.kind]}
            <ChevronDown size={12} aria-hidden="true" />
          </button>
          {open && (
            <div className={Styles.menu} role="menu">
              <p>{t.today.whatIsIt}</p>
              {KINDS.map((kind) => (
                <button key={kind} type="button" role="menuitemradio" aria-checked={kind === m.kind} data-kind={kind} onClick={() => pick(kind)}>
                  <i /> {t.kinds[kind]}
                </button>
              ))}
              <label>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> {t.today.remember}
              </label>
            </div>
          )}
        </div>
        {hasAmount(m.invoice) && <span className={`${Styles.amount} num`}>{money(m.invoice.amount, m.invoice.currency, lang)}</span>}
        <span className={Styles.status} title={m.error || ""}>
          {statusText(m, t)}
        </span>
        <span className={`${Styles.time} num`}>{clock(m.date, lang)}</span>
        <div className={Styles.act}>
          {canApply && (
            <button type="button" className="buttonQuiet" disabled={busy} onClick={() => run("message:apply", m.id)}>
              {t.today.apply}
            </button>
          )}
          {canUndo && (
            <button type="button" className="buttonGhost" disabled={busy} onClick={() => run("message:undo", m.id)} title={t.today.undo}>
              <RotateCcw size={14} aria-hidden="true" /> {t.today.undo}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default MessageRow;
