// Hooks
import useLang from "@/hooks/useLang";

// Utils
import { money, monthName } from "@/utils/shortcuts";

// Styles
import Styles from "../styles.module.scss";

// Twelve months as bars; a click picks the month for the list below.
const MonthChart = ({ totals, currency, month, onMonth }) => {
  const { lang } = useLang();
  const max = Math.max(...totals.map((m) => m.total), 1);

  return (
    <section className={`panel ${Styles.chart}`}>
      {totals.map(({ key, total }) => (
        <button key={key} type="button" aria-pressed={key === month} onClick={() => onMonth(key)} title={money(total, currency, lang)}>
          <span className={`${Styles.value} num`}>{total > 0 ? money(total, currency, lang, 0) : ""}</span>
          <span className={Styles.track}>
            <i style={{ height: `${Math.max((total / max) * 100, total > 0 ? 3 : 0)}%` }} />
          </span>
          <span className={Styles.month}>{monthName(key, lang, "short")}</span>
        </button>
      ))}
    </section>
  );
};

export default MonthChart;
