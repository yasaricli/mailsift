import Link from "next/link";

// Styles
import Styles from "./styles.module.scss";

// A funnel with an envelope flap: mail goes in, only what matters comes out.
const Logo = () => (
  <Link href="/" className={Styles.logo}>
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <path d="M7 9.5h18l-6.6 7.6v5.6l-4.8 2.4v-8z" fill="none" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M11 9.5l5 4 5-4" fill="none" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span>Mailsift</span>
  </Link>
);

export default Logo;
