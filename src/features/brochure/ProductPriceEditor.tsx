import { brochureSavingsOverride } from "./excelProducts";
import { nextSavingMode } from "./InlinePriceEditor";
import { ColorField } from "./ColorField";
import React, { useState } from "react";
import { FileUpload } from "../../components/FileUpload";
import type { Product, Campaign } from "../../domain/models";
import { money } from "./Brochure";
import { Button, Field, Modal } from "./Modals";
import { savingModeFor } from "./offerStyles";
import { t } from "./i18n";
import {
  MAX_SAVINGS_BADGE_SIZE,
  MIN_SAVINGS_BADGE_SIZE,
  savingsBadgeColors,
  savingsBadgeDefaults,
  savingsBadgeSize,
  usesOnlineSavingsCircle,
} from "./savingsBadgeAppearance";
import { SavingsCircleArtwork } from "./RedReferencePrice";
import { ReferenceSavingArtwork } from "./ReferencePriceCard";
import { usesBlueReferencePrice } from "./priceDesign";
import { isBlackFridayBrochure } from "./blackFridayDesign";
import {
  parseProductInstallmentCount,
  productInstallmentAmount,
  productInstallmentCount,
} from "./productInstallment";
import { artworkSaving } from "./priceCardModel";
import { readBrochureImage as readImage } from "./brochureDraftImages";
import "../../styles/savings-badge-controls.css";

export function ProductPriceEditor({
  product,
  campaign,
  focusSavings = false,
  onSave,
  onClose,
}: {
  product: Product;
  campaign: Campaign;
  focusSavings?: boolean;
  onSave: (
    changes: Pick<
      Product,
      | "regular"
      | "sale"
      | "savingMode"
      | "confirmedAboveRegular"
      | "brochureContentPlacement"
      | "brochureInstallmentCount"
      | "savingsBadge"
      | "brochureSavings"
      | "brochureSavingsManual"
    >,
    applyBadgeToAll: boolean,
  ) => void;
  onClose: () => void;
}) {
  const [regular, setRegular] = useState(String(product.regular ?? ""));
  const [sale, setSale] = useState(String(product.sale ?? ""));
  const editableInstallments = campaign.brochureWorkflowVersion === 1;
  const savedInstallments = productInstallmentCount(product, campaign);
  const [installmentsInput, setInstallmentsInput] = useState(String(savedInstallments));
  const [savingMode, setSavingMode] = useState(
    savingModeFor(campaign, product),
  );
  const [savingInputs, setSavingInputs] = useState<
    Partial<Record<"amount" | "percentage", string | null>>
  >({});
  const [showSaving, setShowSaving] = useState(
    product.brochureContentPlacement?.saving?.hidden !== true,
  );
  const [standardLayout, setStandardLayout] = useState(false);
  const [savingsBadge, setSavingsBadge] = useState<Product["savingsBadge"]>(
    product.savingsBadge,
  );
  const [sizeInput, setSizeInput] = useState<string | null>(null);
  const [applyBadgeToAll, setApplyBadgeToAll] = useState(false);
  const [uploadingBadge, setUploadingBadge] = useState(false);
  const badgeDefaults = savingsBadgeDefaults(campaign, {
    ...product,
    savingsBadge,
  });
  const badgeSize = savingsBadgeSize(
    sizeInput === null
      ? savingsBadge?.sizePercent
      : sizeInput ? Number(sizeInput) : undefined,
  );
  const savedColors = savingsBadgeColors({ ...product, savingsBadge });
  const badgeColors = {
    backgroundColor:
      savedColors.backgroundColor || badgeDefaults.backgroundColor,
    textColor: savedColors.textColor || badgeDefaults.textColor,
  };
  const badgeImage = savingsBadge?.image;
  const [confirmedHigher, setConfirmedHigher] = useState(
    Boolean(product.confirmedAboveRegular),
  );
  const regularAmount = Number(regular);
  const saleAmount = Number(sale);
  const hasRegular = Number.isFinite(regularAmount) && regularAmount > 0;
  const regularOptional =
    (product.catalogMissing || product.source === "import") && !regular.trim();
  const valid =
    (hasRegular || regularOptional) &&
    Number.isFinite(saleAmount) &&
    saleAmount > 0;
  const higher = valid && hasRegular && saleAmount > regularAmount;
  const saving =
    valid && saleAmount < regularAmount ? regularAmount - saleAmount : 0;
  const savingType = savingMode === "percentage" ? "percentage" : "amount";
  const savingInput = savingInputs[savingType];
  const savingMaximum = savingType === "percentage" ? 100 : regularAmount;
  const savingValue = Number(savingInput);
  const editingSaving = saving > 0 && savingMode !== "none" && savingInput !== undefined;
  const invalidSaving = editingSaving && savingInput !== null &&
    !(Number.isFinite(savingValue) && savingValue >= 0.01 && savingValue <= savingMaximum);
  let brochureSavings = brochureSavingsOverride(product);
  if (editingSaving) {
    brochureSavings = undefined;
    if (savingInput !== null && !invalidSaving) {
      brochureSavings = {
        type: savingType,
        value: savingValue,
        regular: regularAmount,
        sale: saleAmount,
      };
    }
  }
  const amountBadge = artworkSaving(regularAmount, saleAmount, "amount", brochureSavings);
  const percentBadge = artworkSaving(regularAmount, saleAmount, "percentage", brochureSavings);
  const activeBadge = savingType === "percentage" ? percentBadge : amountBadge;
  const savingLabel = savingType === "percentage" ? t("Savings percentage (%)") : t("Savings amount (€)");
  const installments = editableInstallments
    ? parseProductInstallmentCount(installmentsInput)
    : savedInstallments;
  const monthlyAmount = productInstallmentAmount(
    { ...product, sale: saleAmount },
    installments,
  );
  const { __brand: brandPlacement, ...detailPlacements } = product.detailBlockPlacements || {};
  const hasManualRowLayout = Boolean(
    product.brochureContentPlacement?.details ||
    product.brochureContentPlacement?.specs ||
    Object.keys(detailPlacements).length,
  );
  const previewProduct = {
    ...product,
    regular: regularAmount,
    sale: saleAmount,
    brochureSavings,
    brochureSavingsManual: editingSaving && brochureSavings ? true as const : product.brochureSavingsManual,
    savingsBadge: {
      ...badgeColors,
      image: badgeImage,
      sizePercent: badgeSize ?? badgeDefaults.sizePercent,
    },
    brochureContentPlacement: undefined,
  };
  async function uploadBadge(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024)
      throw new Error(t("Choose an image under 12 MB."));
    setUploadingBadge(true);
    try {
      const image = await readImage(file);
      setSavingsBadge((badge) => ({ ...badge, image }));
    } finally {
      setUploadingBadge(false);
    }
  }
  return (
    <Modal
      title={t("Edit price and savings")}
      kicker={`${product.brand || "PRODUCT"} · ${product.code}`}
      onClose={onClose}
    >
      <div className="cs-price-editor">
        <strong>{product.name}</strong>
        <div className="cs-price-editor-fields">
          <Field label={t("Regular price (€)")}>
            <input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={regular}
              onChange={(event) => {
                setRegular(event.target.value);
                setSavingInputs({});
              }}
            />
          </Field>
          <Field label={t("New offer price (€)")}>
            <input
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={sale}
              onChange={(event) => {
                setSale(event.target.value);
                setSavingInputs({});
                setConfirmedHigher(false);
              }}
              autoFocus={!focusSavings}
            />
          </Field>
          {editableInstallments && (
            <Field label={t("Number of installments")}>
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={installmentsInput}
                onChange={(event) => setInstallmentsInput(event.currentTarget.value)}
              />
            </Field>
          )}
        </div>
        <div className="cs-price-editor-preview" aria-live="polite">
          <span>
            {t("Regular price")}{" "}
            <del>{hasRegular ? `${money(regularAmount)} €` : "—"}</del>
          </span>
          <span>
            {t("Sale price")} <b>{valid ? `${money(saleAmount)} €` : "—"}</b>
          </span>
          <span>
            {installments ?? installmentsInput} {t("installments")}{" "}
            <b>{valid && installments !== undefined ? `${money(monthlyAmount)} €` : "—"}</b>
          </span>
        </div>
        <div className="cs-price-editor-saving">
          <strong>{t("Savings badge in brochure")}</strong>
          <p>{t("Choose which label and value appear for this product.")}</p>
          <label className="cs-price-editor-saving-visibility">
            <input
              type="checkbox"
              checked={showSaving}
              onChange={(event) => setShowSaving(event.target.checked)}
            />
            {t("Show savings badge")}
          </label>
          <div role="group" aria-label={t("Savings badge in brochure")}>
            <button
              type="button"
              className={savingMode === "amount" ? "chosen" : ""}
              disabled={!saving}
              onClick={() => setSavingMode("amount")}
              autoFocus={focusSavings && Boolean(saving) && savingMode === "none"}
            >
              {t("Kurseni")} <b>{amountBadge?.text ?? "—"}</b>
            </button>
            <button
              type="button"
              className={savingMode === "percentage" ? "chosen" : ""}
              disabled={!saving}
              onClick={() => setSavingMode("percentage")}
            >
              {t("Zbritje")} <b>{percentBadge?.text ?? "—"}</b>
            </button>
          </div>
          {saving > 0 && savingMode !== "none" && (
            <div className="cs-savings-value">
              <Field label={savingLabel}>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  max={savingMaximum}
                  step={0.01}
                  autoFocus={focusSavings}
                  aria-invalid={invalidSaving || undefined}
                  value={savingInput ?? (activeBadge ? String(parseFloat(activeBadge.text)) : "")}
                  onChange={(event) => {
                    const { value } = event.currentTarget;
                    setSavingInputs((previous) => ({ ...previous, [savingType]: value }));
                  }}
                />
              </Field>
              <button
                type="button"
                onClick={() => setSavingInputs(previous => ({ ...previous, [savingType]: null }))}
              >
                {t("Calculate from prices")}
              </button>
              {invalidSaving && (
                <small role="alert">{t("Enter a savings value within the allowed range.")}</small>
              )}
            </div>
          )}
          <div className="cs-savings-appearance">
            <div
              className="cs-savings-preview"
              onDoubleClick={(event) => {
                event.stopPropagation();
                if (saving) setSavingMode(nextSavingMode(savingMode));
              }}
              aria-label={t("Savings badge preview")}
            >
              {usesBlueReferencePrice(product, campaign) && !usesOnlineSavingsCircle(campaign) ? (
                <ReferenceSavingArtwork
                  product={previewProduct}
                  savingMode={savingMode}
                />
              ) : (
                <SavingsCircleArtwork
                  product={previewProduct}
                  savingMode={savingMode}
                  variant={
                    isBlackFridayBrochure(campaign) ? "black-friday" : "default"
                  }
                />
              )}
            </div>
            <Field label={t("Badge background color")}>
              <ColorField
                compact
                label={t("Badge background color")}
                value={badgeColors.backgroundColor}
                disabled={Boolean(badgeImage)}
                onChange={(color) =>
                  setSavingsBadge((value) => ({
                    ...value,
                    backgroundColor: color,
                  }))
                }
              />
            </Field>
            <Field label={t("Badge text color")}>
              <ColorField
                compact
                label={t("Badge text color")}
                value={badgeColors.textColor}
                onChange={(color) =>
                  setSavingsBadge((value) => ({
                    ...value,
                    textColor: color,
                  }))
                }
              />
            </Field>
            <Field label={t("Savings badge size (%)")}>
              <input
                aria-label={t("Savings badge size (%)")}
                type="number"
                inputMode="numeric"
                min={MIN_SAVINGS_BADGE_SIZE}
                max={MAX_SAVINGS_BADGE_SIZE}
                value={sizeInput ?? (badgeSize ?? badgeDefaults.sizePercent)}
                placeholder={String(badgeDefaults.sizePercent)}
                onChange={(event) => setSizeInput(event.target.value)}
                onBlur={() => {
                  if (sizeInput && badgeSize !== undefined)
                    setSizeInput(String(badgeSize));
                }}
              />
            </Field>
            <button
              type="button"
              className="cs-savings-reset"
              onClick={() =>
                setSavingsBadge((badge) => {
                  const appearance = { ...badge };
                  delete appearance.backgroundColor;
                  delete appearance.textColor;
                  return appearance;
                })
              }
            >
              {t("Use design colors")}
            </button>
            <div className="cs-savings-image-actions">
              <FileUpload
                accept="image/*"
                aria-label={t("Upload badge image")}
                onChange={(event) => uploadBadge(event.currentTarget.files?.[0])}
              >
                {t(badgeImage ? "Replace badge image" : "Upload badge image")}
              </FileUpload>
              {badgeImage && (
                <Button
                  disabled={uploadingBadge}
                  onClick={() =>
                    setSavingsBadge((badge) => {
                      const colors = { ...badge };
                      delete colors.image;
                      return Object.keys(colors).length ? colors : undefined;
                    })
                  }
                >
                  {t("Restore badge shape")}
                </Button>
              )}
            </div>
          </div>
          <label className="cs-price-editor-saving-visibility cs-savings-scope">
            <input
              type="checkbox"
              checked={applyBadgeToAll}
              onChange={(event) => setApplyBadgeToAll(event.target.checked)}
            />
            {t("Apply savings badge appearance to all offers in this brochure")}
          </label>
          {!saving && (
            <small>
              {t(
                "A savings badge appears when the offer price is lower than the regular price.",
              )}
            </small>
          )}
        </div>
        {higher && (
          <label className="cs-price-editor-confirm">
            <input
              type="checkbox"
              checked={confirmedHigher}
              onChange={(event) => setConfirmedHigher(event.target.checked)}
            />
            {t("Confirm price above regular")}
          </label>
        )}
        {!valid && (
          <p className="cs-price-editor-error" role="alert">
            {t("Enter valid regular and offer prices.")}
          </p>
        )}
        {installments === undefined && (
          <p className="cs-price-editor-error" role="alert">
            {t("Enter a positive whole number of installments.")}
          </p>
        )}
      </div>
      <div className="cs-modal-actions">
        {!focusSavings && (hasManualRowLayout || product.brochureContentPlacement?.price) && (
          <label className="cs-choice-row">
            <input
              type="checkbox"
              checked={standardLayout}
              onChange={(event) => setStandardLayout(event.currentTarget.checked)}
            />
            {t(hasManualRowLayout ? "Use standard offer layout" : "Use standard price layout")}
          </label>
        )}
        <Button onClick={onClose}>{t("Cancel")}</Button>
        <Button
          tone="primary"
          disabled={uploadingBadge || !valid || invalidSaving || installments === undefined || (higher && !confirmedHigher)}
          onClick={() => {
            const brochureContentPlacement = {
              ...product.brochureContentPlacement,
            };
            if (standardLayout) {
              delete brochureContentPlacement.price;
              delete brochureContentPlacement.details;
              delete brochureContentPlacement.specs;
            }
            const savingPlacement = { ...brochureContentPlacement.saving };
            if (showSaving) delete savingPlacement.hidden;
            else savingPlacement.hidden = true;
            if (Object.keys(savingPlacement).length)
              brochureContentPlacement.saving = savingPlacement;
            else delete brochureContentPlacement.saving;
            const appearance = { ...savingsBadge };
            if (badgeSize === undefined) delete appearance.sizePercent;
            else appearance.sizePercent = badgeSize;
            onSave(
              {
                regular: hasRegular ? regularAmount : null,
                sale: saleAmount,
                ...(editableInstallments && installments !== savedInstallments && {
                  brochureInstallmentCount: installments,
                }),
                savingMode,
                ...(editingSaving && {
                  brochureSavings,
                  brochureSavingsManual: brochureSavings ? true : undefined,
                }),
                savingsBadge: Object.keys(appearance).length ? appearance : undefined,
                confirmedAboveRegular: higher && confirmedHigher,
                ...(standardLayout && hasManualRowLayout && {
                  detailBlockPlacements: brandPlacement ? { __brand: brandPlacement } : undefined,
                }),
                brochureContentPlacement: Object.keys(brochureContentPlacement)
                  .length
                  ? brochureContentPlacement
                  : undefined,
              },
              applyBadgeToAll,
            );
            onClose();
          }}
        >
          {t("Save price")}
        </Button>
      </div>
    </Modal>
  );
}
