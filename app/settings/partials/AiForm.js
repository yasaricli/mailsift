import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

// Hooks
import useLang from "@/hooks/useLang";

// Utils
import { fill } from "@/i18n";
import { ask } from "@/utils/socket";

// Styles
import Styles from "../styles.module.scss";

// The OpenAI-compatible endpoint used for mails that don't give themselves away.
const AiForm = ({ settings }) => {
  const { t } = useLang();
  const [form, setForm] = useState({ url: settings.ai.url, model: settings.ai.model, key: "" });
  const [note, setNote] = useState({ text: "", tone: "" });
  const [busy, setBusy] = useState("");
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  useEffect(() => setForm((f) => ({ ...f, url: settings.ai.url, model: settings.ai.model })), [settings.ai.url, settings.ai.model]);

  const run = async (kind, event, data, ok) => {
    setBusy(kind);
    const res = await ask(event, data);
    setBusy("");
    setNote(res?.error ? { text: res.error, tone: "bad" } : { text: ok(res), tone: "good" });
  };

  const save = (e) => {
    e.preventDefault();
    run("save", "settings:save", { ai: form }, () => t.settings.saved);
    setForm({ ...form, key: "" });
  };

  return (
    <form className={`panel ${Styles.ai}`} onSubmit={save}>
      <label>
        <span>{t.settings.aiUrl}</span>
        <input className={Styles.input} placeholder="http://localhost:11434/v1" value={form.url} onChange={set("url")} />
      </label>
      <label>
        <span>{t.settings.aiModel}</span>
        <input className={Styles.input} placeholder="gemma3:12b" value={form.model} onChange={set("model")} />
      </label>
      <label>
        <span>{t.settings.aiKey}</span>
        <input className={Styles.input} type="password" autoComplete="new-password" placeholder={settings.ai.hasKey ? t.settings.aiKeyStored : t.settings.aiKeyNone} value={form.key} onChange={set("key")} />
      </label>
      <footer>
        <p data-tone={note.tone}>{note.text}</p>
        {settings.ai.hasKey && (
          <button type="button" className="buttonGhost" onClick={() => run("clear", "settings:save", { ai: { ...form, clearKey: true } }, () => t.settings.saved)}>
            {t.settings.aiClear}
          </button>
        )}
        <button type="button" className="buttonQuiet" disabled={!!busy} onClick={() => run("test", "ai:test", form, (res) => fill(t.settings.testOk, { kind: t.kinds[res.kind]?.toLowerCase() || res.kind }))}>
          <Sparkles size={14} aria-hidden="true" /> {busy === "test" ? t.settings.testing : t.settings.test}
        </button>
        <button className="button" disabled={!!busy}>
          {t.settings.save}
        </button>
      </footer>
    </form>
  );
};

export default AiForm;
