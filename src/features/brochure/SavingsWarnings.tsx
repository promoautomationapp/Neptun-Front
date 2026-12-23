import React from "react";
import { getLanguage, t } from "./i18n";
import type { SavingsWarning } from "./compareSavings";
import "../../styles/savings-warnings.css";

export function SavingsWarnings({
  warnings,
  source,
  expanded = false,
}: {
  warnings: readonly SavingsWarning[];
  source: "excel" | "brochure";
  expanded?: boolean;
}) {
  if (!warnings.length) return null;
  const number = new Intl.NumberFormat(getLanguage() === "en" ? "en" : "sq", {
    maximumFractionDigits: 2,
  });
  return (
    <details className="cs-savings-warnings" open={expanded || undefined}>
      <summary>
        {t(
          source === "excel"
            ? "Excel savings errors"
            : "Incorrect savings on brochure badges",
        )}{" "}
        ({warnings.length})
      </summary>
      <ul>
        {warnings.map((warning, index) => {
          const unit = warning.type === "amount" ? " €" : "%";
          return (
            <li
              key={JSON.stringify([
                warning.code,
                warning.type,
                warning.page,
                warning.row,
                index,
              ])}
            >
              <strong>{warning.name || warning.code}</strong>
              {warning.name && warning.code ? ` (${warning.code})` : ""}
              {warning.page ? ` · ${t("Page")} ${warning.page}` : ""}
              {warning.row ? ` · ${t("Excel row")} ${warning.row}` : ""}
              <span>
                {t(warning.type === "amount" ? "Kurseni" : "Zbritje")} ·{" "}
                {t(source === "excel" ? "Excel" : "On badge")}{" "}
                <b>
                  {typeof warning.value === "number"
                    ? number.format(warning.value) + unit
                    : warning.value}
                </b>{" "}
                · {t("Correct from prices")}{" "}
                <b>
                  {number.format(warning.expected)}
                  {unit}
                </b>
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
