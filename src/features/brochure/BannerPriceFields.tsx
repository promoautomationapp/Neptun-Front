import { brochureSavingsOverride } from "./excelProducts";
import React from "react";
import type { BannerProduct, Campaign } from "../../domain/models";
import { Field } from "./Modals";
import { t } from "./i18n";
import { savingModeFor } from "./offerStyles";
import { artworkSaving } from "./priceCardModel";
import { productInstallmentAmount, productInstallmentCount } from "./productInstallment";

function AmountField({ label, value, onCommit, max, whole = false, clearable = false }: {
  label: string;
  value: number;
  onCommit: (value: number) => void;
  max?: number;
  whole?: boolean;
  clearable?: boolean;
}) {
  const formatted = value ? String(value) : "";
  return (
    <Field label={label}>
      <input key={formatted} defaultValue={formatted} type="number"
        inputMode={whole ? "numeric" : "decimal"} min={whole ? 1 : 0.01}
        max={max} step={whole ? 1 : 0.01}
        onKeyDown={event => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        onBlur={event => {
          const input = event.currentTarget;
          if (!input.value && clearable && !input.validity.badInput) {
            input.value = formatted;
            return onCommit(0);
          }
          if (!input.value || !input.checkValidity()) {
            input.value = formatted;
            return;
          }
          if (input.valueAsNumber !== value) onCommit(input.valueAsNumber);
        }}
      />
    </Field>
  );
}

export function BannerPriceFields({ offer, campaign, update }: {
  offer: BannerProduct;
  campaign: Campaign;
  update: (changes: Partial<BannerProduct>) => void;
}) {
  const regular = Number(offer.regular);
  const sale = Number(offer.sale);
  const mode = savingModeFor(campaign, offer);
  const count = offer.brochureInstallmentCount ?? productInstallmentCount(offer, campaign);
  const saving = artworkSaving(regular, sale, mode, brochureSavingsOverride(offer));
  const savingMode = mode === "percentage" ? "percentage" : "amount";
  const resetPrices: Partial<BannerProduct> = {
    brochureSavings: undefined,
    brochureSavingsManual: undefined,
    bannerMonthly: undefined,
    savingMode: mode === "none" ? undefined : savingMode,
  };
  return (
    <div className="np-banner-price-fields">
      <AmountField label={t("Regular price (€)")} value={regular} clearable
        onCommit={value => update({ ...resetPrices, regular: value || null })} />
      <AmountField label={t("New offer price (€)")} value={sale}
        onCommit={value => update({ ...resetPrices, sale: value })} />
      {regular > sale && sale > 0 && <>
        <Field label={t("Show savings as")}>
          <select value={mode} onChange={event => update({
            savingMode: event.target.value === "percentage" ? "percentage" : "amount",
            brochureSavings: undefined,
            brochureSavingsManual: undefined,
          })}>
            {mode === "none" && <option value="none" disabled>{t("None")}</option>}
            <option value="percentage">{t("Discount %")}</option>
            <option value="amount">{t("Save €")}</option>
          </select>
        </Field>
        {mode !== "none" && <AmountField key={mode} clearable
          label={mode === "percentage" ? t("Discount %") : t("Save €")}
          value={parseFloat(saving?.text || "")} max={mode === "percentage" ? 100 : regular}
          onCommit={value => update({ savingMode, brochureSavingsManual: value ? true : undefined, brochureSavings: value
            ? { type: savingMode, regular, sale, value } : undefined })} />}
      </>}
      <AmountField label={t("Number of installments")} value={count} whole
        onCommit={value => update({ brochureInstallmentCount: value, bannerMonthly: undefined })} />
      {sale > 0 && <AmountField label={t("Monthly installment (€)")} clearable
        value={productInstallmentAmount(offer, count)}
        onCommit={amount => update({ bannerMonthly: amount ? { amount, count, sale } : undefined })} />}
      <button type="button" className="cs-button" onClick={() => update(resetPrices)}>
        {t("Recalculate savings and installments")}
      </button>
    </div>
  );
}
