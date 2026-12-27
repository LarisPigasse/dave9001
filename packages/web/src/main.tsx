import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { LocaleContext, detectLocale } from "./i18n";
import "./styles/theme.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

const locale = detectLocale(navigator.languages);
document.documentElement.lang = locale;

createRoot(root).render(
  <StrictMode>
    <LocaleContext value={locale}>
      <App />
    </LocaleContext>
  </StrictMode>,
);
