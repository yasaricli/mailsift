"use client";

import { useEffect, useState } from "react";

// Partials
import InvoiceRow from "./partials/InvoiceRow";
import MonthChart from "./partials/MonthChart";
import Subscriptions from "./partials/Subscriptions";

// Hooks
import useLang from "@/hooks/useLang";

// Store
import useLiveStore from "@/store/useLiveStore";
import usePrefsStore from "@/store/usePrefsStore";

// Utils
import { hasAmount } from "@/lib/amount";
import { fill } from "@/i18n";
import { ask } from "@/utils/socket";
import { lastMonths, money, monthKey, monthName } from "@/utils/shortcuts";

// Styles
import Styles from "./styles.module.scss";

const sum = (list) => list.reduce((total, m) => total + (m.invoice?.amount || 0), 0);

// the currency most invoices are in comes first
const currenciesOf = (invoices) => {
  const counts = {};
  invoices.forEach((m) => hasAmount(m.invoice) && (counts[m.invoice.currency || "TRY"] = (counts[m.invoice.currency || "TRY"] || 0) + 1));
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
};

const Invoices = () => {
  const { t, lang } = useLang();
  const { invoices, invoicesLoaded, setInvoices } = useLiveStore();
  const connected = useLiveStore((state) => state.connected);
  const { currency: chosen, setCurrency } = usePrefsStore();
  const months = lastMonths(12);
  const [month, setMonth] = useState(months.at(-1));

  useEffect(() => {
    if (connected) ask("invoices").then(setInvoices);
  }, [connected, setInvoices]);

  const currencies = currenciesOf(invoices);
  const currency = currencies.includes(chosen) ? chosen : currencies[0] || "TRY";
  const priced = invoices.filter((m) => (m.invoice?.currency || "TRY") === currency || !hasAmount(m.invoice));
  const totals = months.map((key) => ({ key, total: sum(priced.filter((m) => monthKey(m.date) === key)) }));
  const used = totals.filter((m) => m.total > 0);
  const average = used.length ? used.reduce((a, m) => a + m.total, 0) / used.length : 0;
  const inMonth = priced.filter((m) => monthKey(m.date) === month);

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>{t.invoices.title}</h1>
          <p>{t.invoices.lead}</p>
        </div>
        {currencies.length > 1 && (
          <div className="segmented">
            {currencies.map((c) => (
              <button key={c} type="button" aria-pressed={c === currency} onClick={() => setCurrency(c)}>
                {c}
              </button>
            ))}
          </div>
        )}
      </header>

      {invoicesLoaded && !invoices.length && <p className={`panel empty`}>{t.invoices.empty}</p>}

      {!!invoices.length && (
        <>
          <section className={Styles.stats}>
            {[
              [t.invoices.thisMonth, totals.at(-1).total, priced.filter((m) => monthKey(m.date) === months.at(-1)).length],
              [t.invoices.lastMonth, totals.at(-2).total, priced.filter((m) => monthKey(m.date) === months.at(-2)).length],
              [t.invoices.average, average],
            ].map(([label, value, count], i) => (
              <div key={label} className={`panel ${Styles.stat}`} data-first={i === 0}>
                <span>{label}</span>
                <strong className="display">{money(value, currency, lang, 0)}</strong>
                {count !== undefined && <small>{fill(t.invoices.count, { n: count })}</small>}
              </div>
            ))}
          </section>

          <MonthChart totals={totals} currency={currency} month={month} onMonth={setMonth} />

          <Subscriptions invoices={priced} currency={currency} />

          <section className={`panel ${Styles.list}`}>
            <h2>{fill(t.invoices.list, { month: monthName(month, lang) })}</h2>
            {!inMonth.length && <p className="empty">{t.invoices.emptyMonth}</p>}
            {inMonth.map((m) => (
              <InvoiceRow key={m.id} message={m} currency={currency} />
            ))}
          </section>
        </>
      )}
    </>
  );
};

export default Invoices;
