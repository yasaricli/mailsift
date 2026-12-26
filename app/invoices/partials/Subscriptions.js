// Components
import Avatar from "@/components/Avatar";

// Hooks
import useLang from "@/hooks/useLang";

// Utils
import { hasAmount } from "@/lib/amount";
import { fill } from "@/i18n";
import { lastMonths, money, monthKey, shortDate } from "@/utils/shortcuts";

// Styles
import Styles from "../styles.module.scss";

const DAY = 86_400_000;

// A vendor that billed in at least two of the last four months, with when the next bill should come.
const findSubscriptions = (invoices) => {
  const recent = new Set(lastMonths(4));
  const byVendor = Map.groupBy(
    invoices.filter((m) => hasAmount(m.invoice) && recent.has(monthKey(m.date))),
    (m) => (m.invoice.vendor || m.from).toLowerCase(),
  );
  return [...byVendor.values()]
    .filter((list) => new Set(list.map((m) => monthKey(m.date))).size >= 2)
    .map((list) => {
      const last = list.reduce((a, b) => (new Date(b.date) > new Date(a.date) ? b : a));
      const next = new Date(last.date).getTime() + 30 * DAY;
      return {
        vendor: last.invoice.vendor || last.name || last.from,
        from: last.from,
        average: list.reduce((a, m) => a + m.invoice.amount, 0) / list.length,
        next,
        late: Date.now() > next + 7 * DAY,
      };
    })
    .sort((a, b) => b.average - a.average);
};

const Subscriptions = ({ invoices, currency }) => {
  const { t, lang } = useLang();
  const subs = findSubscriptions(invoices);
  if (!subs.length) return null;

  return (
    <section className={Styles.subs}>
      <header>
        <h2>{t.invoices.subscriptions}</h2>
        <p>{t.invoices.subscriptionsLead}</p>
      </header>
      <div className={Styles.subGrid}>
        {subs.map((s) => (
          <article key={s.vendor} className={`panel ${Styles.sub}`}>
            <Avatar name={s.vendor} address={s.from} size={36} />
            <div>
              <strong>{s.vendor}</strong>
              <span className="display">{money(s.average, currency, lang)}</span>
              <small data-late={s.late}>{s.late ? t.invoices.late : fill(t.invoices.next, { date: shortDate(s.next, lang) })}</small>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

export default Subscriptions;
