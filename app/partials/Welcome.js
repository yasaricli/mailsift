// Components
import AccountDialog from "@/components/AccountDialog";

// Hooks
import useLang from "@/hooks/useLang";

// Styles
import Styles from "../styles.module.scss";

// The first screen, before any inbox is connected.
const Welcome = () => {
  const { t } = useLang();
  return (
    <section className={Styles.welcome}>
      <div>
        <h1>{t.welcome.title}</h1>
        <p>{t.welcome.text}</p>
        <AccountDialog primary />
        <small>{t.welcome.demo}</small>
      </div>
      <ol className="panel">
        {t.welcome.steps.map(([title, text], i) => (
          <li key={title}>
            <span className="num">{i + 1}</span>
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default Welcome;
