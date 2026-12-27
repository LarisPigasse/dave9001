import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LocaleContext, detectLocale, type Locale } from "../src/i18n";
import { StartPage } from "../src/pages";
import type { Company } from "../src/types";

const render = (company: Company | null, locale: Locale = "it") =>
  renderToStaticMarkup(
    <LocaleContext value={locale}>
      <StartPage company={company} />
    </LocaleContext>,
  );

describe("start page", () => {
  it.each<[Locale, string]>([
    ["it", "Inizia ora"],
    ["en", "Start now"],
  ])("invites to start when there is no company (%s)", (locale, text) => {
    const html = render(null, locale);
    expect(html).toContain("DAVE 9001");
    expect(html).toContain(text);
  });

  it("shows the company name instead of the invitation", () => {
    const html = render({ name: "Rossi Forniture" });
    expect(html).toContain("DAVE 9001");
    expect(html).toContain("Rossi Forniture");
    expect(html).not.toContain("<button");
  });
});

describe("detectLocale", () => {
  it.each<[string[], Locale]>([
    [["it-IT", "en"], "it"],
    [["en-GB"], "en"],
    [["fr-FR", "it"], "it"],
    [["fr-FR"], "en"],
    [[], "en"],
  ])("%j -> %s", (preferred, expected) => {
    expect(detectLocale(preferred)).toBe(expected);
  });
});
