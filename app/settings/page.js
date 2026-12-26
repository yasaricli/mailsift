"use client";

// Components
import AccountDialog from "@/components/AccountDialog";

// Partials
import Accounts from "./partials/Accounts";
import AiForm from "./partials/AiForm";
import Behaviour from "./partials/Behaviour";

// Hooks
import useLang from "@/hooks/useLang";

// Store
import useLiveStore from "@/store/useLiveStore";

// Styles
import Styles from "./styles.module.scss";

const Settings = () => {
  const { t } = useLang();
  const settings = useLiveStore((state) => state.settings);

  return (
    <>
      <header className="pageHead">
        <h1>{t.settings.title}</h1>
      </header>

      <section className={Styles.section}>
        <header>
          <h2>{t.settings.inboxes}</h2>
          <p>{t.settings.inboxesLead}</p>
          <AccountDialog />
        </header>
        <Accounts />
      </section>

      {settings && (
        <>
          <section className={Styles.section}>
            <header>
              <h2>{t.settings.behaviour}</h2>
            </header>
            <Behaviour settings={settings} />
          </section>

          <section className={Styles.section}>
            <header>
              <h2>{t.settings.ai}</h2>
              <p>{t.settings.aiLead}</p>
            </header>
            <AiForm settings={settings} />
          </section>
        </>
      )}
    </>
  );
};

export default Settings;
