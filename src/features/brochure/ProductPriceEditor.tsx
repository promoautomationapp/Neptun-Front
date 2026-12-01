import { ColorField } from "./ColorField";
import React, { useState } from "react";
import { FileUpload } from "../../components/FileUpload";
import type { Product, Campaign } from "../../domain/models";
import { installmentCount, money } from "./Brochure";
import { Button, Field, Modal } from "./Modals";
import { savingModeFor } from "./offerStyles";
import { t } from "./i18n";
import {
  savingsBadgeColors,
  savingsBadgeDefaults,
  usesOnlineSavingsCircle,
} from "./savingsBadgeAppearance";
import { SavingsCircleArtwork } from "./RedReferencePrice";
import { ReferenceSavingArtwork } from "./ReferencePriceCard";
import { usesBlueReferencePrice } from "./priceDesign";
import { isBlackFridayBrochure } from "./blackFridayDesign";
import { productInstallmentAmount } from "./productInstallment";
import { artworkSaving } from "./priceCardModel";
import { readImage } from "./utils";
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
      | "savingsBadge"
    >,
  ) => void;
  onClose: () => void;
}) {
  const [regular, setRegular] = useState(String(product.regular ?? ""));
  const [sale, setSale] = useState(String(product.sale ?? ""));
  const [savingMode, setSavingMode] = useState(
    savingModeFor(campaign, product),
  );
  const [showSaving, setShowSaving] = useState(
    product.brochureContentPlacement?.saving?.hidden !== true,
  );
  const [savingsBadge, setSavingsBadge] = useState<Product["savingsBadge"]>(
    product.savingsBadge,
  );
  const [uploadingBadge, setUploadingBadge] = useState(false);
  const badgeDefaults = savingsBadgeDefaults(campaign, product);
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
  const percent = saving
    ? Number(
        artworkSaving(
          regularAmount,
          saleAmount,
          "percentage",
          product.brochureSavings,
        )?.text.replace("%", ""),
      )
    : 0;
  const installments = installmentCount(campaign);
  const monthlyAmount = productInstallmentAmount(
    { ...product, sale: saleAmount },
    installments,
  );
  const previewProduct = {
    ...product,
    regular: regularAmount,
    sale: saleAmount,
    savingsBadge: { ...badgeColors, image: badgeImage },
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
              onChange={(event) => setRegular(event.target.value)}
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
                setConfirmedHigher(false);
              }}
              autoFocus={!focusSavings}
            />
          </Field>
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
            {installments} {t("installments")}{" "}
            <b>{valid ? `${money(monthlyAmount)} €` : "—"}</b>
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
              autoFocus={focusSavings && Boolean(saving)}
            >
              {t("Kurseni")} <b>{saving ? `${money(saving)} €` : "—"}</b>
            </button>
            <button
              type="button"
              className={savingMode === "percentage" ? "chosen" : ""}
              disabled={!saving}
              onClick={() => setSavingMode("percentage")}
            >
              {t("Zbritje")} <b>{saving ? `${percent}%` : "—"}</b>
            </button>
          </div>
          <div className="cs-savings-appearance">
            <div
              className="cs-savings-preview"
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
            <button
              type="button"
              className="cs-savings-reset"
              onClick={() =>
                setSavingsBadge(badgeImage ? { image: badgeImage } : undefined)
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
      </div>
      <div className="cs-modal-actions">
        <Button onClick={onClose}>{t("Cancel")}</Button>
        <Button
          tone="primary"
          disabled={uploadingBadge || !valid || (higher && !confirmedHigher)}
          onClick={() => {
            const brochureContentPlacement = {
              ...product.brochureContentPlacement,
            };
            const savingPlacement = { ...brochureContentPlacement.saving };
            if (showSaving) delete savingPlacement.hidden;
            else savingPlacement.hidden = true;
            if (Object.keys(savingPlacement).length)
              brochureContentPlacement.saving = savingPlacement;
            else delete brochureContentPlacement.saving;
            onSave({
              regular: hasRegular ? regularAmount : null,
              sale: saleAmount,
              savingMode,
              savingsBadge,
              confirmedAboveRegular: higher && confirmedHigher,
              brochureContentPlacement: Object.keys(brochureContentPlacement)
                .length
                ? brochureContentPlacement
                : undefined,
            });
            onClose();
          }}
        >
          {t("Save price")}
        </Button>
      </div>
    </Modal>
  );
}
