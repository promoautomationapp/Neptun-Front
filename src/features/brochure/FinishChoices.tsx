import React, { useEffect, useState } from "react";
import type { FinishDecision, FinishReview } from "./finishReview";
import { suggestFinishes } from "./finishSuggestions";
import { t } from "./i18n";

export function FinishChoices({
  review,
  decision,
  setDecisions,
  manual = false,
}: {
  review: FinishReview;
  decision?: FinishDecision;
  setDecisions: React.Dispatch<
    React.SetStateAction<Record<string, FinishDecision>>
  >;
  manual?: boolean;
}) {
  const { key, items, caption } = review;
  const [checked, setChecked] = useState(false);
  // Each instance is keyed by its source rows. Ignore late replies after
  // switching worksheets and never override an editor's decision.
  const [source] = useState(review);
  useEffect(() => {
    if (!source.canSuggest || decision || checked) return;
    const controller = new AbortController();
    const start = setTimeout(async () => {
      const suggestion = await suggestFinishes(source, controller.signal);
      if (controller.signal.aborted) return;
      setChecked(true);
      if (suggestion)
        setDecisions((prev) =>
          prev[key] ? prev : { ...prev, [key]: suggestion },
        );
    }, 400);
    const deadline = setTimeout(() => {
      controller.abort();
      setChecked(true);
    }, 30_000);
    return () => {
      clearTimeout(start);
      clearTimeout(deadline);
      controller.abort();
    };
  }, [source, key, decision, checked, setDecisions]);

  const choose = (value: FinishDecision) =>
    setDecisions((prev) => ({ ...prev, [key]: value }));
  return (
    <fieldset className="cs-finish-review">
      <legend>
        {t(manual ? "Color variants?" : "Colors or a set?")} ·{" "}
        {decision?.caption || caption}
      </legend>
      {!decision && (
        <small role="status">
          {t(
            review.canSuggest && !checked
              ? "Checking color variants with AI…"
              : "Please confirm whether these are color variants.",
          )}
        </small>
      )}
      {decision?.suggested && (
        <small role="status">
          {t("AI suggested these colors. You can adjust them below.")}
        </small>
      )}
      {items.map((item) => (
        <div key={item.code}>
          {decision?.mode === "colors" && (
            <input
              type="color"
              style={{ borderRadius: "50%" }}
              aria-label={item.name}
              value={decision.swatches?.[item.code] || item.hex || "#808080"}
              onChange={(event) =>
                choose({
                  ...decision,
                  suggested: false,
                  mode: "colors",
                  swatches: {
                    ...decision.swatches,
                    [item.code]: event.currentTarget.value,
                  },
                })
              }
            />
          )}
          <span>
            {item.name} · {item.code}
            {decision?.mode === "colors" &&
              !item.hex &&
              !decision.swatches?.[item.code] && (
                <strong> · {t("Choose a color")}</strong>
              )}
          </span>
        </div>
      ))}
      <label>
        <input
          type="radio"
          name={key}
          checked={decision?.mode === "colors"}
          onChange={() => choose({ ...decision, mode: "colors" })}
        />
        {t("Same product in different colors, one price")}
      </label>
      <label>
        <input
          type="radio"
          name={key}
          checked={decision?.mode === "set"}
          onChange={() =>
            choose({ ...decision, mode: "set", suggested: false })
          }
        />
        {t(
          manual
            ? "Keep products separate"
            : "Different products sold together",
        )}
      </label>
      {decision?.mode === "colors" && (
        <small>{t("Click a swatch to choose the color.")}</small>
      )}
    </fieldset>
  );
}
