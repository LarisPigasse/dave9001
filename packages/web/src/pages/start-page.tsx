import { useTranslate } from "../i18n";
import type { Company } from "../types";

interface StartPageProps {
  /** Null until the company has been created. */
  company: Company | null;
}

export function StartPage({ company }: StartPageProps) {
  const translate = useTranslate();

  return (
    <>
      <h1 className="text-logo">DAVE 9001</h1>
      {company ? (
        <p className="text-subtitle text-text-secondary">{company.name}</p>
      ) : (
        <button
          type="button"
          className="text-subtitle cursor-pointer rounded-full border border-border-default px-8 py-2 text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-border-strong"
        >
          {translate("start.begin")}
        </button>
      )}
    </>
  );
}
