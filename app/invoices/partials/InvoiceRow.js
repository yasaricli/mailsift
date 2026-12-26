import { useState } from "react";

// Components
import Avatar from "@/components/Avatar";

// Hooks
import useLang from "@/hooks/useLang";

// Utils
import { hasAmount } from "@/lib/amount";
import { ask } from "@/utils/socket";
import { money, shortDate } from "@/utils/shortcuts";

// Styles
import Styles from "../styles.module.scss";

// One invoice; a click on the amount lets you fix it when it was read wrong.
const InvoiceRow = ({ message: m, currency }) => {
  const { t, lang } = useLang();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");

  const start = () => {
    setAmount(hasAmount(m.invoice) ? String(m.invoice.amount) : "");
    setEditing(true);
  };

  const save = async (e) => {
    e.preventDefault();
    await ask("invoice:edit", { id: m.id, amount, currency: m.invoice?.currency || currency, vendor: m.invoice?.vendor || m.name });
    setEditing(false);
  };

  return (
    <div className={Styles.invoice}>
      <span className={`${Styles.date} num`}>{shortDate(m.date, lang)}</span>
      <Avatar name={m.invoice?.vendor || m.name} address={m.from} size={32} />
      <div className={Styles.who}>
        <strong>{m.invoice?.vendor || m.name || m.from}</strong>
        <span>{m.subject}</span>
      </div>
      {editing ? (
        <form onSubmit={save} className={Styles.edit}>
          <input className="num" autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onBlur={() => setEditing(false)} aria-label={t.invoices.amount} />
          <button className="button" onMouseDown={(e) => e.preventDefault()}>
            {t.invoices.save}
          </button>
        </form>
      ) : (
        <button type="button" className={`${Styles.money} num`} data-empty={!hasAmount(m.invoice)} onClick={start}>
          {hasAmount(m.invoice) ? money(m.invoice.amount, m.invoice.currency, lang) : t.invoices.noAmount}
        </button>
      )}
    </div>
  );
};

export default InvoiceRow;
