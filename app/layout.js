import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";

// Global styles load first so modules can override them
import "@/styles/main.scss";

// Components
import Shell from "@/components/Shell";

const sans = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-mono" });
const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-display" });

// runs before the first paint, so the page never flashes in the other theme
const THEME_SCRIPT = `try { const t = JSON.parse(localStorage.getItem("mailsift.prefs")).state.theme; if (t !== "system") document.documentElement.dataset.theme = t } catch {}`;

export const metadata = {
  title: "Mailsift",
  description: "Your inbox, sifted: ads and newsletters out, invoices filed, the rest left alone",
  robots: { index: false, follow: false },
};

const RootLayout = ({ children }) => (
  <html lang="en" className={`${sans.variable} ${mono.variable} ${display.variable}`} suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
    </head>
    <body>
      <Shell>{children}</Shell>
    </body>
  </html>
);

export default RootLayout;
