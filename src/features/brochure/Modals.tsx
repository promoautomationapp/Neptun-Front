import { needsFinishDecision, type FinishDecision } from "./finishReview";
import { catalogFinishReview } from "./catalogFinishReview";
import { FinishChoices } from "./FinishChoices";
import { PickerColorChoices, usePickerColors } from "./PickerColorChoices";
import { SavingsWarnings } from "./SavingsWarnings";
import { worksheetSavingsWarnings } from "./compareSavings";
import { reuseImportedProductPhotos } from "./savedWorksheetPhotos";
import { driloninDesign, setDriloninValidity } from "./driloninPresets";
import { DetailsPlacementChoices } from "./DetailsPlacementChoices";
import { defaultProductDetailPlacement } from "./mobileDetails";
import { ProductDetailRows } from "./ProductDetailRows";
import { ProductDetailLivePreview } from "./ProductDetailLivePreview";
import "../../styles/product-detail-editor.css";
import {
  BrochurePresetPicker,
  BrochurePresetPreview,
} from "./BrochurePresetPicker";
import { availableBrochurePresets } from "./brochurePresets";
import type { BrochurePreset } from "./brochurePresets";
import { BrochureImportNotices } from "./BrochureImportNotices";
import { FileUpload } from "../../components/FileUpload";
import { EditorIcon } from "./EditorIcon";
import { Modal } from "../../components/Modal";
import { SearchableSelect } from "../../components/SearchableSelect";
import type {
  Product,
  Settings,
  Campaign,
  Gradient,
  BrochureImportWarning,
} from "../../domain/models";
import { getLanguage, t } from "./i18n";
import { MissingCatalogNotice } from "./MissingCatalogNotice";
import { hasRegularPrice } from "./missingCatalog";
import React, { useDeferredValue, useEffect, useMemo, useState } from "react";
import { FilterDate, FilterSelect } from "./FilterControls";
import { CategoryTreeSelect } from "./CategoryTreeSelect";
import { productCategoryPath } from "../settings/categoryHierarchy";
import type { ImportTable, ImportSheet } from "./importAnalysis";
import type { ImportRow } from "./importRowGroups";
import type { BrochureImportColumns } from "./brochureImport";
import {
  correctionSaleColumn,
  planBrochureCorrections,
  type BrochureCorrection,
  type BrochureCorrectionSheet,
} from "./brochureCorrections";
import { analyzeImportRows, selectImportTable } from "./importAnalysis";
import {
  analyzeBrochureRows,
  inferBrochureColumns,
  parseBrochurePosition,
  sortBrochureProducts,
} from "./brochureImport";
import { discount, money, validSale } from "./Brochure";
import { normalize } from "./utils";
import {
  campaignDefaults,
  defaultCampaignType,
  visibleCampaignTypes,
} from "../settings/campaign-defaults";
import {
  isEdaysCampaignType,
  resolveSettings,
} from "../settings/settings.schema";
import { ProductArtworkControls } from "./ProductArtworkControls";
import { BundleOfferControls } from "./BundleOfferControls";
import { savedDetailEntries } from "./detailFacts";
import { isMobilePhone, mobileDetailEntries } from "./mobileDetails";
import { conditionerDetailEntries } from "./conditionerDetails";
import { isAirConditioner } from "./productArtwork";
import { isAppleProduct } from "./priceDesign";
import { InchValueFields } from "./InchValueFields";
import { ProductLayoutControls } from "./ProductLayoutControls";
import { displaySpecs } from "./tvSpecs";
import { warrantyText } from "./warranty";
import { OfferStyleControls } from "./OfferStyleControls";
import { savingModeFor } from "./offerStyles";
import { searchProducts } from "./productSearch";
import { BackgroundPicker } from "./BackgroundPicker";
import { BrochureGridPicker } from "./BrochureGridPicker";
import { BrochureFormatPicker } from "./BrochureFormatPicker";
import { ProductGallery, productWebsiteLink } from "../products/ProductGallery";
import { neptunProductUrl } from "../products/productUrls";
import { ProductInformation } from "../products/ProductInformation";
import { useCatalogPhotos } from "../products/useCatalogPhotos";
import { brochureFormatSelection } from "./brochureFormat";
import { lightBackground, pageBackgroundContrastColor } from "./pageBackground";
import { BrandLogoPreview, applyBrandLogoAppearance } from "./BrandLogoPreview";
import type { BrandLogoMode } from "./brandLogoAppearance";
import { brochureBrandName } from "./brandLogos";

function spreadsheetColumn(index: number): string {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    result = String.fromCharCode(65 + ((value - 1) % 26)) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

export function Button({
  children,
  tone = "secondary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: string }) {
  return (
    <button className={`cs-button ${tone}`} type="button" {...props}>
      {children}
    </button>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <label className="cs-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function ProductImage({
  product,
  preferRemote = false,
}: {
  product: Partial<Product>;
  preferRemote?: boolean;
}) {
  const sources = [
    ...new Set(
      [
        preferRemote && product.imageUrl,
        product.image,
        product.localImage,
        !preferRemote && product.imageUrl,
      ].filter(
        (value): value is string => typeof value === "string" && Boolean(value),
      ),
    ),
  ];
  const [sourceIndex, setSourceIndex] = useState(0);
  useEffect(
    () => setSourceIndex(0),
    [product.image, product.imageUrl, product.localImage, preferRemote],
  );
  return sources[sourceIndex] ? (
    <img
      src={sources[sourceIndex]}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setSourceIndex((index) => index + 1)}
    />
  ) : (
    <span className="cs-product-placeholder">{t("NO IMAGE")}</span>
  );
}
export { Modal } from "../../components/Modal";

export function CreateCampaign({
  settings,
  catalog = [],
  onCreate,
  onClose,
}: {
  settings: Settings;
  catalog?: Product[];
  onCreate: (campaign: Campaign) => void;
  onClose: () => void;
}) {
  const [initialSettings] = useState(() => resolveSettings(settings));
  const [presets] = useState(() => availableBrochurePresets(initialSettings));
  const [selectedPreset, setSelectedPreset] = useState(
    () =>
      presets.find(
        (preset) => preset.id === initialSettings.defaultBrochurePresetId,
      ) ?? presets[0]!,
  );
  const [previewPreset, setPreviewPreset] = useState<BrochurePreset | null>(
    null,
  );
  const initialDesign = selectedPreset.design;
  const workspaceType = defaultCampaignType(initialSettings);
  const typeOptions = visibleCampaignTypes(initialSettings);
  const edaysType = typeOptions.find(isEdaysCampaignType);
  const suggestedType = (preset: BrochurePreset) =>
    initialSettings.defaultCampaignTypeId &&
    preset.design.brochureReferenceDesign === "drilonin-eday"
      ? edaysType ?? workspaceType
      : workspaceType;
  const initialType = suggestedType(selectedPreset);
  const suggestedName = (value: string) =>
    `${t(value)} ${new Date().getFullYear()}`;
  const [type, setType] = useState(initialType.name);
  const [typeEdited, setTypeEdited] = useState(false);
  const [name, setName] = useState(suggestedName(initialType.name));
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [dateMode, setDateMode] = useState("range");
  const [backgroundColor, setBackgroundColor] = useState(
    initialDesign.productBackgroundColor ??
      initialSettings.brochure.productBackground.color,
  );
  const [backgroundGradient, setBackgroundGradient] = useState<Gradient | null>(
    initialDesign.productBackgroundGradient === undefined
      ? initialSettings.brochure.productBackground.gradient
      : initialDesign.productBackgroundGradient,
  );
  const [backgroundImage, setBackgroundImage] = useState(
    initialDesign.productBackgroundImage ??
      initialSettings.brochure.productBackground.image,
  );
  const [brandLogoMode, setBrandLogoMode] = useState<BrandLogoMode>(
    initialDesign.brandLogoMode || "auto",
  );
  const [brandLogoColor, setBrandLogoColor] = useState<string | undefined>(
    initialDesign.brandLogoColor,
  );
  const [brandLogoOverride, setBrandLogoOverride] = useState(false);
  const [layout, setLayout] = useState<string>(
    initialDesign.layout ?? initialSettings.brochure.layout,
  );
  const [autoProductLayout, setAutoProductLayout] = useState(
    initialDesign.autoProductLayout ??
      initialSettings.brochure.automaticProductLayout,
  );
  const [brochureFormat, setBrochureFormat] = useState<string>(
    initialDesign.brochureFormat ?? initialSettings.brochure.format,
  );
  const [formatEdited, setFormatEdited] = useState(false);
  const [tagline, setTagline] = useState(
    initialDesign.tagline ??
      (initialDesign.showCoverMessage ? initialType.tagline : ""),
  );
  const [taglineEdited, setTaglineEdited] = useState(false);
  const [showCoverBand, setShowCoverBand] = useState(
    initialDesign.showCoverBand ?? initialSettings.brochure.showCoverBand,
  );
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | undefined>(undefined);
  const [importedProducts, setImportedProducts] = useState<Product[]>([]);
  const [importedFileName, setImportedFileName] = useState("");
  const [importMetadata, setImportMetadata] =
    useState<Parameters<ImportSalesProps["onApply"]>[2]>(null);
  const [error, setError] = useState("");
  const theme = lightBackground(
    pageBackgroundContrastColor(
      {
        productBackgroundColor: backgroundColor,
        productBackgroundGradient: backgroundGradient,
      },
      "product",
    ),
  )
    ? "light"
    : "blue";
  function choosePreset(preset: BrochurePreset) {
    setSelectedPreset(preset);
    const d = preset.design;
    const nextType = typeEdited ? type : suggestedType(preset).name;
    if (nextType !== type) {
      setType(nextType);
      if (name === suggestedName(type) && nextType !== "Other")
        setName(suggestedName(nextType));
    }
    setBackgroundColor(d.productBackgroundColor ?? "");
    setBackgroundGradient(d.productBackgroundGradient ?? null);
    setBackgroundImage(d.productBackgroundImage ?? "");
    setBrandLogoMode(d.brandLogoMode || "auto");
    setBrandLogoColor(d.brandLogoColor);
    setBrandLogoOverride(false);
    setLayout(d.layout ?? "feature3");
    setAutoProductLayout(d.autoProductLayout ?? true);
    if (!formatEdited)
      setBrochureFormat(d.brochureFormat ?? initialSettings.brochure.format);
    setShowCoverBand(d.showCoverBand ?? false);
    setTagline(
      d.tagline ??
        (d.showCoverMessage
          ? (typeOptions.find((item) => item.name === nextType)?.tagline ?? "")
          : ""),
    );
    setTaglineEdited(false);
  }
  function chooseBackgroundColor(value: string) {
    setBackgroundColor(value);
    setBackgroundGradient(null);
    setBackgroundImage("");
  }
  function chooseBackgroundGradient(value: Gradient | null) {
    setBackgroundGradient(value);
    setBackgroundImage("");
  }
  function chooseBackgroundImage(value: string) {
    setBackgroundImage(value);
    setBackgroundGradient(null);
  }
  function chooseType(value: string) {
    setType(value);
    setTypeEdited(true);
    if (!taglineEdited)
      setTagline(
        selectedPreset.design.tagline ??
          (selectedPreset.design.showCoverMessage
            ? typeOptions.find((item) => item.name === value)?.tagline || ""
            : ""),
      );

    if (value !== "Other") setName(suggestedName(value));
  }
  function create() {
    const finalEndDate = dateMode === "single" ? startDate : endDate;
    if (!name.trim() || !startDate || !finalEndDate)
      return setError(t("Add a campaign name and both dates."));
    if (finalEndDate < startDate)
      return setError(t("End date must be on or after the start date."));
    const createdCampaign: Campaign = {
      ...campaignDefaults(initialSettings, undefined, type),
      ...structuredClone(selectedPreset.design),
      brochurePresetId: selectedPreset.id,
      brochureWorkflowVersion: 1,
      skipDuplicateInverterDetail: true,
      wifiAbovePhoto: true,
      id: crypto.randomUUID(),
      name: name.trim(),
      type: type === "Other" ? "Custom campaign" : type,
      tagline,
      startDate,
      endDate: finalEndDate,
      status: "in_progress",
      theme,
      layout,
      autoProductLayout,
      centerSingleProductRows: true,
      uppercaseFirstFilledDetail: false,
      sharedProductDefaults: true,
      ...brochureFormatSelection(brochureFormat, initialSettings.customFormats),
      productBackgroundColor: backgroundGradient ? "" : backgroundColor,
      productBackgroundGradient: backgroundGradient,
      productBackgroundImage: backgroundImage,
      brandLogoMode,
      brandLogoColor,
      coverImage: "",
      showCoverBand,
      showCoverMessage: Boolean(tagline.trim()),
      products: importedProducts,
      ...(importMetadata?.brochureImport
        ? {
            coverProductCodes: importedProducts
              .filter((product) => product.brochurePage === 1)
              .map((product) => String(product.code)),
            brochureImportWarnings: importMetadata.warnings,
          }
        : {}),
      pages: {},
      storesSnapshot: structuredClone(
        driloninDesign(selectedPreset.design)
          ? selectedPreset.design.storesSnapshot || initialSettings
          : initialSettings,
      ),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setDriloninValidity(createdCampaign);
    if (brandLogoOverride)
      applyBrandLogoAppearance(createdCampaign, {
        brandLogoMode,
        brandLogoColor,
      });
    onCreate(createdCampaign);
  }
  if (importOpen)
    return (
      <ImportSales
        catalog={catalog}
        initialFile={importFile}
        preserveWorksheet
        onApply={(products, _skipped, metadata) => {
          setImportedProducts(products);
          setImportedFileName(importFile?.name || "");
          setImportMetadata(metadata);
          setImportOpen(false);
        }}
        onClose={() => setImportOpen(false)}
      />
    );
  return (
    <>
      <Modal
        title={t("Create a campaign")}
        kicker={t("01 / CAMPAIGN SETUP")}
        onClose={onClose}
        wide
      >
        <div className="cs-create-grid cs-create-simple">
          <div className="cs-create-fields">
            <BrochurePresetPicker
              compact
              presets={presets}
              value={selectedPreset.id}
              onChange={choosePreset}
              onPreview={setPreviewPreset}
            />
            <div className="cs-campaign-type-picker">
              <FilterSelect
                label={t("Campaign type")}
                value={type}
                onChange={chooseType}
                options={[
                  ...typeOptions.map((item) => ({
                    value: item.name,
                    label: t(item.name),
                  })),
                  ...(!typeOptions.some(
                    (item) => item.name === "Custom campaign",
                  ) &&
                  (!initialSettings.defaultCampaignTypeId ||
                    !typeOptions.length)
                    ? [
                        {
                          value: "Custom campaign",
                          label: t("Custom campaign"),
                        },
                      ]
                    : []),
                ]}
              />
            </div>
            <Field label={t("Campaign name")}>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t("Your campaign name")}
              />
            </Field>
            <section
              className="cs-create-products"
              aria-label={t("Campaign products")}
            >
              <div className="cs-create-products-info">
                <span
                  className={`cs-create-products-icon ${importedProducts.length ? "ready" : ""}`}
                >
                  <EditorIcon
                    name={importedProducts.length ? "check" : "pages"}
                  />
                </span>
                <div>
                  <strong>
                    {importedProducts.length
                      ? `${importedProducts.length} ${t(importedProducts.length === 1 ? "product ready" : "products ready")}`
                      : t("Products")}
                  </strong>
                  <small>
                    {importedProducts.length && importedFileName
                      ? importedFileName
                      : t(
                          "Upload an Excel or CSV file to build your brochure.",
                        )}
                  </small>
                </div>
              </div>
              <div className="cs-create-products-actions">
                <FileUpload
                  accept=".csv,.xlsx,.xls"
                  aria-label={t(
                    importedProducts.length
                      ? "Replace products"
                      : "Upload products",
                  )}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) {
                      setImportFile(file);
                      setImportOpen(true);
                    }
                  }}
                >
                  {t(
                    importedProducts.length
                      ? "Replace products"
                      : "Upload products",
                  )}
                </FileUpload>
                {importedProducts.length > 0 && (
                  <button
                    type="button"
                    className="cs-create-products-clear"
                    onClick={() => {
                      setImportedProducts([]);
                      setImportedFileName("");
                      setImportMetadata(null);
                    }}
                  >
                    <EditorIcon name="trash" />
                    {t("Remove")}
                  </button>
                )}
              </div>
            </section>
            <BrandLogoPreview
              campaign={{
                ...selectedPreset.design,
                theme,
                brandLogoMode,
                brandLogoColor,
                brandLogos:
                  selectedPreset.design.brandLogos ||
                  initialSettings.brandLogos,
                productBackgroundColor: backgroundColor,
                productBackgroundGradient: backgroundGradient,
                productBackgroundImage: backgroundImage,
              }}
              products={importedProducts.length ? importedProducts : catalog}
              onChange={(changes) => {
                if (changes.brandLogoMode)
                  setBrandLogoMode(changes.brandLogoMode);
                if ("brandLogoColor" in changes)
                  setBrandLogoColor(changes.brandLogoColor);
                setBrandLogoOverride(true);
              }}
            />
            <div
              className="cs-date-mode"
              role="group"
              aria-label={t("Campaign duration")}
            >
              <button
                type="button"
                className={dateMode === "single" ? "active" : ""}
                aria-pressed={dateMode === "single"}
                onClick={() => setDateMode("single")}
              >
                {t("One day")}
              </button>
              <button
                type="button"
                className={dateMode === "range" ? "active" : ""}
                aria-pressed={dateMode === "range"}
                onClick={() => {
                  setDateMode("range");
                  if (endDate < startDate) setEndDate(startDate);
                }}
              >
                {t("Date range")}
              </button>
            </div>
            <div
              className={
                dateMode === "single" ? "cs-one-date" : "cs-two-fields"
              }
            >
              <FilterDate
                label={t(
                  dateMode === "single" ? "Campaign date" : "Start date",
                )}
                value={startDate}
                onChange={(value: string) => {
                  setStartDate(value);
                  if (dateMode === "range" && endDate < value)
                    setEndDate(value);
                }}
              />
              {dateMode === "range" && (
                <FilterDate
                  label={t("End date")}
                  value={endDate}
                  min={startDate || undefined}
                  onChange={setEndDate}
                />
              )}
            </div>
            <BrochureFormatPicker
              value={brochureFormat}
              customFormats={initialSettings.customFormats}
              onChange={(value) => {
                setBrochureFormat(value);
                setFormatEdited(true);
              }}
            />

            <details className="cs-create-options">
              <summary>
                <span className="cs-create-settings-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  >
                    <path d="M4 6h16M4 12h16M4 18h16" />
                    <circle cx="8" cy="6" r="2" fill="#edf5fa" />
                    <circle cx="16" cy="12" r="2" fill="#edf5fa" />
                    <circle cx="10" cy="18" r="2" fill="#edf5fa" />
                  </svg>
                </span>
                <span>
                  {t("Customize design (optional)")}
                  <small>{t("Colors, cover and layout")}</small>
                </span>
                <span className="cs-create-settings-chevron" aria-hidden="true">
                  ⌄
                </span>
              </summary>
              {initialDesign.brochureReferenceDesign !== "drilonin-shtator" && (
                <div>
                  <label className="cs-create-cover-band">
                    <input
                      type="checkbox"
                      checked={showCoverBand}
                      onChange={(event) =>
                        setShowCoverBand(event.target.checked)
                      }
                    />
                    <span>{t("Show UUU / hajde! section")}</span>
                  </label>
                  <Field label={t("Cover message")}>
                    <input
                      value={tagline}
                      onChange={(event) => {
                        setTaglineEdited(true);
                        setTagline(event.target.value);
                      }}
                      placeholder={t("A short message for the cover")}
                    />
                  </Field>
                </div>
              )}
              <div className="cs-create-design">
                <span className="cs-label">{t("BROCHURE DIRECTION")}</span>
                <h3>{t("Choose a foundation.")}</h3>
                <p>
                  {t(
                    "Every page keeps the NEPTUN identity, offer price system and campaign dates.",
                  )}
                </p>
                <p className="cs-muted">
                  {t("Inside pages background")} ·{" "}
                  {t(
                    "The cover keeps its own background. Change it separately in cover settings.",
                  )}
                </p>
                <BackgroundPicker
                  compact
                  color={backgroundColor}
                  defaultColor="#245b89"
                  gradient={backgroundGradient}
                  image={backgroundImage}
                  onChange={chooseBackgroundColor}
                  onGradientChange={chooseBackgroundGradient}
                  onImageChange={chooseBackgroundImage}
                  scopeLabel="Default product pages"
                />
                <span className="cs-label">{t("Grid")}</span>
                <BrochureGridPicker
                  value={layout}
                  onChange={(value) => {
                    setLayout(value);
                    setAutoProductLayout(false);
                  }}
                />
                {autoProductLayout && (
                  <p className="cs-control-help">
                    {t("MacBooks use two products per row by default.")}
                  </p>
                )}
                <p className="cs-create-design-reminder">
                  {t(
                    "Background and grid can be changed later. Run AI again after changing the background.",
                  )}
                </p>
              </div>
            </details>
          </div>
        </div>
        {error && <p className="cs-error">{error}</p>}
        <div className="cs-modal-actions">
          <Button onClick={onClose}>{t("Cancel")}</Button>
          <Button tone="primary" onClick={create}>
            {t("Create campaign →")}
          </Button>
        </div>
      </Modal>
      {previewPreset && (
        <BrochurePresetPreview
          preset={previewPreset}
          format={
            formatEdited
              ? brochureFormatSelection(brochureFormat, initialSettings.customFormats)
              : undefined
          }
          settings={initialSettings}
          onClose={() => setPreviewPreset(null)}
          onUse={(preset) => {
            choosePreset(preset);
            setPreviewPreset(null);
          }}
        />
      )}
    </>
  );
}

function ImportPriceRow({
  product,
  higher = false,
}: {
  product: Product;
  higher?: boolean;
}) {
  const percent = higher
    ? Math.round((Number(product.sale) / Number(product.regular) - 1) * 100)
    : discount(product.regular, product.sale);
  return (
    <article className="cs-import-price-row">
      <div className="cs-import-price-image">
        <ProductImage product={product} />
      </div>
      <div className="cs-import-price-product">
        <strong>{product.name}</strong>
        <MissingCatalogNotice product={product} variant="badge" />
        <small>
          {product.brand && <span>{product.brand}</span>}
          <span>
            {t("Code")}: {product.code}
          </span>
        </small>
      </div>
      <div className="cs-import-price-values">
        <div>
          <span>{t("Regular price")}</span>
          {hasRegularPrice(product) ? (
            <del>{money(product.regular)} €</del>
          ) : (
            <span>—</span>
          )}
        </div>
        <div>
          <span>{t("New sale price")}</span>
          <strong>{money(product.sale)} €</strong>
        </div>
        {hasRegularPrice(product) && percent > 0 && (
          <em className={higher ? "higher" : ""}>
            {higher ? "+" : "−"}
            {percent}%
          </em>
        )}
      </div>
    </article>
  );
}

export interface ImportSalesOptions {
  brochureImport: boolean;
  replaceCurrentProducts: boolean;
  warnings: BrochureImportWarning[];
}

export interface ImportSalesProps {
  catalog: Product[];
  initialFile?: File;
  showReplaceProducts?: boolean;
  preferCatalogBrand?: boolean;
  preserveWorksheet?: boolean;
  correctionCampaign?: Pick<Campaign, "products" | "pageArtworks">;
  onApplyCorrections?: (sheet: BrochureCorrectionSheet, selected: BrochureCorrection[]) => void;
  onApply: (
    products: Product[],
    skipped?: number,
    metadata?: ImportSalesOptions | null,
  ) => void;
  onClose: () => void;
}

function usePhotoLookup(enabled: boolean) {
  const pending = React.useRef<AbortController | null>(null);
  const [checkingPhotos, setCheckingPhotos] = useState(false);
  const [lookupError, setLookupError] = useState("");
  useEffect(() => () => pending.current?.abort(), []);

  async function lookup(products: Product[]) {
    if (!enabled) return products;
    if (pending.current) return null;
    const controller = new AbortController();
    pending.current = controller;
    setCheckingPhotos(true);
    setLookupError("");
    try {
      const result = await reuseImportedProductPhotos(products, controller.signal);
      return controller.signal.aborted ? null : result;
    } catch {
      if (!controller.signal.aborted)
        setLookupError(t("Saved photos could not be checked. Try again before preparing new versions."));
      return null;
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setCheckingPhotos(false);
    }
  }
  return { checkingPhotos, lookupError, lookup };
}

export function ImportSales({
  catalog,
  initialFile,
  showReplaceProducts = false,
  preferCatalogBrand = false,
  preserveWorksheet = false,
  correctionCampaign,
  onApplyCorrections,
  onApply,
  onClose,
}: ImportSalesProps) {
  const [fileName, setFileName] = useState("");
  const pickerColors = usePickerColors();
  const [sheets, setSheets] = useState<
    Array<ImportSheet & { startColumn: number }>
  >([]);
  const [sheetName, setSheetName] = useState("");
  const [headerIndex, setHeaderIndex] = useState(-1);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<readonly ImportRow[]>([]);
  const [rowOffset, setRowOffset] = useState(2);
  const [codeCol, setCodeCol] = useState(0);
  const [priceCol, setPriceCol] = useState(1);
  const [brochureColumns, setBrochureColumns] = useState<
    Omit<BrochureImportColumns, "codeCol" | "priceCol">
  >({
    categoryCol: -1,
    warrantyCol: -1,
    imageCol: -1,
    positionCol: -1,
    detailsCol: -1,
    nameCol: -1,
    colorCol: -1,
    regularCol: -1,
    brandCol: -1,
    setCol: -1,
  });
  const [correctionColumns, setCorrectionColumns] = useState(brochureColumns);
  const [decisions, setDecisions] = useState<Record<string, FinishDecision>>({});
  const [includeHigher, setIncludeHigher] = useState(false);
  const [includeIncomplete, setIncludeIncomplete] = useState(true);
  const [replaceCurrentProducts, setReplaceCurrentProducts] = useState(false);
  const [correctionsOnly, setCorrectionsOnly] = useState(false);
  const [correctionPriceCol, setCorrectionPriceCol] = useState(-1);
  const [excludedCorrections, setExcludedCorrections] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { checkingPhotos, lookupError, lookup } = usePhotoLookup(preserveWorksheet);
  const activeSheet = sheets.find((sheet) => sheet.name === sheetName);
  const mappedColumns = correctionsOnly ? correctionColumns : brochureColumns;
  const setMappedColumns = correctionsOnly ? setCorrectionColumns : setBrochureColumns;
  const canCorrect = Boolean(correctionCampaign?.products.length && onApplyCorrections);
  const tableProducts = useMemo(() => [
    ...catalog,
    ...(correctionCampaign?.products || []).flatMap(product => [
      product,
      ...(product.bundleProducts || []),
      ...(product.brochureVariants || []).flatMap(variant =>
        variant.code ? [{ ...product, code: variant.code }] : [],
      ),
    ]),
  ], [catalog, correctionCampaign?.products]);
  function applyTable(table: ImportTable) {
    pickerColors.reset();
    setHeaders(table.headers);
    setDecisions({});
    setRows(table.rows);
    setRowOffset(table.rowOffset);
    setSheetName(table.sheetName);
    setHeaderIndex(table.headerIndex);
    setCodeCol(table.codeCol);
    setPriceCol(table.priceCol);
    const saleColumn = correctionSaleColumn(table.headers);
    setCorrectionPriceCol(saleColumn);
    setExcludedCorrections(new Set());
    setBrochureColumns(
      inferBrochureColumns(table.headers, table.rows, [
        table.codeCol,
        table.priceCol,
      ]),
    );
    setCorrectionColumns(
      inferBrochureColumns(table.headers, table.rows, [
        table.codeCol,
        saleColumn,
      ]),
    );
    setIncludeHigher(false);
  }
  async function load(file: File | undefined) {
    if (!file) return;
    setFileName("");
    setSheets([]);
    setRows([]);
    setError("");
    setBusy(true);
    try {
      const reader = window.XLSX;
      if (!reader) throw new Error(t("Spreadsheet reader is unavailable."));
      if (file.size > 25 * 1024 * 1024)
        throw new Error(t("Choose a spreadsheet smaller than 25 MB."));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const buffer = await file.arrayBuffer();
      const workbook = reader.read(buffer, { type: "array" });
      const sheets = workbook.SheetNames.map((name) => {
        const sheet = workbook.Sheets[name];
        const range = sheet?.["!ref"]
          ? reader.utils.decode_range(sheet["!ref"])
          : null;
        return {
          name,
          startRow: range?.s.r ?? 0,
          startColumn: range?.s.c ?? 0,
          data: reader.utils.sheet_to_json(sheet, {
            header: 1,
            defval: "",
            raw: false,
            blankrows: true,
          }),
        };
      });
      const table = selectImportTable(sheets, tableProducts);
      if (!table)
        throw new Error(
          t("The file needs at least two columns and one product row."),
        );
      setSheets(sheets);
      applyTable(table);
      setFileName(file.name);
      setError("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("Could not read that file."),
      );
    } finally {
      setBusy(false);
    }
  }
  const initialLoad = React.useRef(load);
  initialLoad.current = load;
  const loadedInitialFile = React.useRef<File | undefined>(undefined);
  useEffect(() => {
    if (initialFile && loadedInitialFile.current !== initialFile) {
      loadedInitialFile.current = initialFile;
      void initialLoad.current(initialFile);
    }
  }, [initialFile]);
  const analysis = useMemo(
    () =>
      analyzeImportRows(
        rows,
        codeCol,
        priceCol,
        catalog,
        rowOffset,
        brochureColumns.regularCol,
        brochureColumns.setCol,
        { ...brochureColumns, preferCatalogBrand, preserveWorksheet },
      ),
    [rows, codeCol, priceCol, catalog, rowOffset, brochureColumns, preferCatalogBrand, preserveWorksheet],
  );
  const brochureAnalysis = useMemo(
    () =>
      brochureColumns.positionCol >= 0
        ? analyzeBrochureRows(
            rows,
            { ...brochureColumns, codeCol, priceCol, preferCatalogBrand, preserveWorksheet },
            catalog,
            rowOffset,
            decisions,
          )
        : analyzeBrochureRows(
            [],
            { ...brochureColumns, codeCol, priceCol, preferCatalogBrand, preserveWorksheet },
            catalog,
            rowOffset,
            decisions,
          ),
    [decisions, rows, brochureColumns, codeCol, priceCol, catalog, rowOffset, preferCatalogBrand, preserveWorksheet],
  );
  const isBrochureImport =
    brochureColumns.positionCol >= 0 &&
    rows.some((row) => parseBrochurePosition(row[brochureColumns.positionCol]));
  const candidates = [
    ...(isBrochureImport && includeIncomplete
      ? brochureAnalysis.incompleteProducts
      : []),
    ...(isBrochureImport
      ? brochureAnalysis.products.filter(
          (product: Product) =>
            !hasRegularPrice(product) ||
            includeHigher ||
            Number(product.sale) <= Number(product.regular),
        )
      : [...analysis.discounted, ...analysis.withoutRegular]),
    ...(!isBrochureImport && includeHigher
      ? analysis.higher.map((product: Product) => ({
          ...product,
          confirmedAboveRegular: true,
        }))
      : []),
  ];
  const unpositioned = !isBrochureImport && preserveWorksheet
    ? catalogFinishReview(candidates, decisions) : null;
  const finishReviews = unpositioned?.reviews ?? brochureAnalysis.finishReviews;
  const needsDecision = finishReviews.some(review =>
    needsFinishDecision(review, decisions[review.key]));
  const ready = pickerColors.apply(isBrochureImport
    ? sortBrochureProducts(candidates)
    : unpositioned?.products ?? candidates);
  const excelSavingsWarnings = useMemo(() => worksheetSavingsWarnings(
    rows,
    correctionsOnly
      ? { ...correctionColumns, codeCol, priceCol: correctionPriceCol }
      : { ...brochureColumns, codeCol, priceCol },
    rowOffset,
  ), [rows, correctionsOnly, correctionColumns, brochureColumns, codeCol, correctionPriceCol, priceCol, rowOffset]);
  const correctionSheet = useMemo((): BrochureCorrectionSheet => ({
    rows,
    columns: {
      ...correctionColumns, headers, codeCol, priceCol: correctionPriceCol,
      preserveWorksheet,
    },
  }), [correctionColumns, codeCol, correctionPriceCol, headers, preserveWorksheet, rows]);
  const corrections = useMemo(() => correctionsOnly && correctionCampaign
    ? planBrochureCorrections(correctionCampaign, correctionSheet)
    : null, [correctionsOnly, correctionCampaign, correctionSheet]);
  const selectedCorrections = corrections?.updates.filter(({ key }) => !excludedCorrections.has(key)) || [];
  return (
    <Modal
      title={t(correctionsOnly ? "Update brochure from Excel" : "Import sale prices")}
      kicker={t("MATCH PRODUCTS BY CODE")}
      onClose={onClose}
      wide
    >
      <div className="cs-import-intro">
        <div>
          <strong>{t("CSV or Excel")}</strong>
          <p>{correctionsOnly ? t("Review corrections by product code. Banners, photos, sizes and positions are kept.") : <>
            {t(
              "We find codes, names and sale prices. If the workbook has brochure positions, the import also builds page order and product details.",
            )}{" "}
            {t(
              "Multiple codes in one cell become one offer with a shared price.",
            )}
          </>}</p>
        </div>
        <FileUpload
          accept=".csv,.xlsx,.xls"
          disabled={busy || checkingPhotos}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            load(file);
          }}
        >
          {busy ? t("Reading spreadsheet…") : t("Choose file")}
        </FileUpload>
      </div>
      <SavingsWarnings warnings={excelSavingsWarnings} source="excel" expanded />
      {canCorrect && (
        <div className="cs-import-sheet-rules cs-import-corrections-option">
          <label>
            <input type="checkbox" checked={correctionsOnly} disabled={busy || checkingPhotos}
              onChange={(event) => {
                setCorrectionsOnly(event.currentTarget.checked);
                setReplaceCurrentProducts(false);
              }} />
            <span>{t("Apply Excel changes only")}</span>
          </label>
          <small>{t("Update products already in this brochure and keep the design.")}</small>
        </div>
      )}
      {showReplaceProducts && !correctionsOnly && (
        <div className="cs-import-sheet-rules">
          <label>
            <input
              type="checkbox"
              checked={replaceCurrentProducts}
              onChange={(event) =>
                setReplaceCurrentProducts(event.target.checked)
              }
            />
            <span>{t("Replace current products")}</span>
          </label>
          <small>
            {t(
              replaceCurrentProducts
                ? "Use this file as the entire campaign product list."
                : "Keep current products, add new ones and update matching codes.",
            )}
          </small>
        </div>
      )}
      {busy && (
        <p className="cs-import-loading" role="status">
          <span />
          {t("Finding product codes and sale prices…")}
        </p>
      )}
      {fileName && (
        <>
          <div className="cs-file-status">
            <b>▤</b>
            <div>
              <strong>{fileName}</strong>
              <small>
                {sheetName} · {rows.length} {t("rows")} ·{" "}
                {correctionsOnly ? <>{corrections?.matched || 0} {t("matching product codes")}</> : <>
                {isBrochureImport
                  ? brochureAnalysis.products.length
                  : analysis.discounted.length +
                    analysis.withoutRegular.length}{" "}
                {t("products")} ·{" "}
                {
                  (isBrochureImport
                    ? brochureAnalysis.skipped
                    : analysis.skipped
                  ).length
                }{" "}
                {t("unmatched or invalid")} ·{" "}
                {isBrochureImport ? brochureAnalysis.ignored : analysis.ignored}{" "}
                {t("heading or empty rows ignored")}</>}
              </small>
            </div>
          </div>
          {sheets.length > 1 && (
            <div className="cs-import-sheet-picker">
              <Field label={t("Spreadsheet tab")}>
                <SearchableSelect
                  value={sheetName}
                  onChange={(event) => {
                    const table = selectImportTable(sheets, tableProducts, {
                      sheetName: event.target.value,
                    });
                    if (table) applyTable(table);
                  }}
                >
                  {sheets.map((sheet) => (
                    <option key={sheet.name} value={sheet.name}>
                      {sheet.name}
                    </option>
                  ))}
                </SearchableSelect>
              </Field>
              <small>
                {t(
                  "Only the selected tab is imported. Choose the tab whose products and positions you want to use.",
                )}
              </small>
            </div>
          )}
          {!correctionsOnly && isBrochureImport && (
            <div className="cs-import-sheet-rules">
              <p>
                {t(
                  "The first number is the page and the second is the order. Page 1 is the cover and order 0 is valid. At the same position, matching models and prices share color choices. Different models form a combined offer.",
                )}
              </p>
            </div>
          )}
          <details
            className="cs-create-options cs-import-mapping"
            open={
              !correctionsOnly && !isBrochureImport &&
              analysis.discounted.length +
                analysis.withoutRegular.length +
                analysis.higher.length +
                analysis.unchanged.length ===
                0
            }
          >
            <summary>{t("Change spreadsheet columns (optional)")}</summary>
            <div className="cs-import-source-options">
              <Field label={t("Header row")}>
                <SearchableSelect
                  value={headerIndex}
                  onChange={(event) => {
                    const table = selectImportTable(sheets, tableProducts, {
                      sheetName,
                      headerIndex: Number(event.target.value),
                    });
                    if (table) applyTable(table);
                  }}
                >
                  <option value={-1}>{t("No header row")}</option>
                  {(activeSheet?.data || []).slice(0, 120).map((row, index) =>
                    row?.some((cell) => String(cell ?? "").trim()) ? (
                      <option key={index} value={index}>
                        {t("Row")} {(activeSheet?.startRow || 0) + index + 1}:{" "}
                        {row
                          .filter(Boolean)
                          .slice(0, 4)
                          .map(String)
                          .join(" · ")
                          .slice(0, 80)}
                      </option>
                    ) : null,
                  )}
                </SearchableSelect>
              </Field>
            </div>
            <div className="cs-two-fields cs-import-columns">
              <FilterSelect
                label={t("Product code column")}
                value={codeCol}
                onChange={(value: React.SetStateAction<number>) => {
                  setCodeCol(value);
                  setIncludeHigher(false);
                }}
                options={headers.map((header, index) => ({
                  value: index,
                  label: `${spreadsheetColumn(index + (activeSheet?.startColumn || 0))} · ${header || `${t("Column")} ${index + 1}`}`,
                }))}
              />
              <FilterSelect
                label={t("New sale price column")}
                value={correctionsOnly ? correctionPriceCol : priceCol}
                onChange={(value: React.SetStateAction<number>) => {
                  if (correctionsOnly) setCorrectionPriceCol(value);
                  else setPriceCol(value);
                  setIncludeHigher(false);
                }}
                options={[...(correctionsOnly ? [{ value: -1, label: t("Not mapped") }] : []), ...headers.map((header, index) => ({
                  value: index,
                  label: `${spreadsheetColumn(index + (activeSheet?.startColumn || 0))} · ${header || `${t("Column")} ${index + 1}`}`,
                }))]}
              />
            </div>
            <Field label={t("Set column (Pulla, optional)")}>
              <SearchableSelect
                value={mappedColumns.setCol}
                onChange={(event) =>
                  setMappedColumns((current) => ({
                    ...current,
                    setCol: Number(event.target.value),
                  }))
                }
              >
                <option value={-1}>{t("Not mapped")}</option>
                {headers.map((value, index) => (
                  <option key={index} value={index}>
                    {value || `${t("Column")} ${index + 1}`}
                  </option>
                ))}
              </SearchableSelect>
              <small>
                {t(
                  "Consecutive rows marked Set become one offer with one shared price.",
                )}
              </small>
            </Field>
            {rows.length > 0 && (
              <div className="cs-import-brochure-fields">
                <strong>{t("Brochure columns")}</strong>
                {!correctionsOnly && <p>
                  {t(
                    "Page 1 is the cover. Products with the same position and model become one card with color choices.",
                  )}
                </p>}
                {(
                  [
                    ["positionCol", t("Brochure position")],
                    ["nameCol", t("Product name")],
                    ["detailsCol", t("Product details")],
                    ["regularCol", t("Regular price")],
                    ["brandCol", t("Brand")],
                    ["categoryCol", t("Category")],
                    ["warrantyCol", t("Warranty")],
                    ["imageCol", t("Product image")],
                    ["colorCol", t("Color (optional)")],
                    ["installmentCountCol", t("Number of installments")],
                  ] satisfies Array<[keyof BrochureImportColumns, string]>
                ).filter(([field]) => correctionsOnly
                  ? field !== "imageCol" && field !== "categoryCol"
                  : field !== "installmentCountCol"
                ).map(([field, label]) => (
                  <Field key={field} label={label}>
                    <SearchableSelect
                      value={mappedColumns[field]}
                      onChange={(event) =>
                        setMappedColumns((current) => ({
                          ...current,
                          [field]: Number(event.target.value),
                        }))
                      }
                    >
                      <option value={-1}>{t("Not mapped")}</option>
                      {headers.map((value, index) => (
                        <option key={index} value={index}>
                          {spreadsheetColumn(
                            index + (activeSheet?.startColumn || 0),
                          )}{" "}
                          · {value}
                        </option>
                      ))}
                    </SearchableSelect>
                  </Field>
                ))}
              </div>
            )}
          </details>
          {correctionsOnly && corrections ? (
            <section className="cs-excel-corrections">
              <h3>{t("Review Excel corrections")}</h3>
              {corrections.updates.length ? (
                <div className="cs-excel-correction-list">
                  {corrections.updates.map(({ key, before, changes }) => (
                    <div className="cs-excel-correction" key={key}>
                      <label>
                        <input type="checkbox" checked={!excludedCorrections.has(key)}
                          onChange={(event) => {
                            const checked = event.currentTarget.checked;
                            setExcludedCorrections(previous => {
                              const next = new Set(previous);
                              if (checked) next.delete(key);
                              else next.add(key);
                              return next;
                            });
                          }} />
                        <strong>{before.name}</strong>
                        <small>{before.code}{before.brochurePage ? ` · ${t("Page")} ${before.brochurePage}` : ""}</small>
                      </label>
                      <ul>
                        {changes.map(({ field, before, after }, index) => (
                          <li key={index}>
                            <span>{t(field)}</span>
                            {before && <del>{before}</del>}
                            {before && <span aria-hidden="true">→</span>}
                            <b>{after}</b>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="cs-import-no-match">{t("No Excel corrections to apply to matching products.")}</p>
              )}
              {corrections.unmatched > 0 && <p>{corrections.unmatched} {t("codes outside this brochure were skipped.")}</p>}
              {corrections.protectedFields.length > 0 && (
                <p>{t("Kept existing values where edits or conflicting rows need review.")} {corrections.protectedFields.map(field => t(field)).join(" · ")}</p>
              )}
            </section>
          ) : <>
          {isBrochureImport && (
            <div className="cs-import-brochure-summary" role="status">
              <strong>
                {brochureAnalysis.products.length} {t("brochure products")}
              </strong>
              <span>
                {brochureAnalysis.matchedRows} {t("source rows")} ·{" "}
                {
                  brochureAnalysis.products.filter(
                    (product: Product) =>
                      !product.image ||
                      product.bundleProducts?.some(
                        (member) =>
                          !member.image &&
                          !member.localImage &&
                          !member.imageUrl,
                      ),
                  ).length
                }{" "}
                {t("need a photo")}
              </span>
            </div>
          )}
          {isBrochureImport &&
            brochureAnalysis.products.some(
              (product: Product) =>
                hasRegularPrice(product) &&
                Number(product.sale) > Number(product.regular),
            ) && (
              <label className="cs-import-confirm-higher">
                <input
                  type="checkbox"
                  checked={includeHigher}
                  onChange={(event) => setIncludeHigher(event.target.checked)}
                />
                <span>
                  {t("Include products priced above regular after review")}
                </span>
              </label>
            )}
          {finishReviews.map(review => (
            <FinishChoices manual={!isBrochureImport} key={review.key} review={review} decision={decisions[review.key]}
              setDecisions={setDecisions} />
          ))}
          <PickerColorChoices products={ready} onChange={pickerColors.edit} />
          {isBrochureImport && (
            <BrochureImportNotices
              warnings={brochureAnalysis.warnings}
              products={brochureAnalysis.products}
            />
          )}
          {ready.some((product: Product) => product.catalogMissing) && (
            <p className="cs-import-missing-info" role="status">
              {t(
                "Products missing from the catalog will be added with the Excel details and prices. We will look for an exact product photo; you can upload your own anytime.",
              )}
            </p>
          )}
          {isBrochureImport &&
            brochureAnalysis.incompleteProducts.length > 0 && (
              <div className="cs-import-missing-info" role="status">
                <strong>
                  {brochureAnalysis.incompleteProducts.length}{" "}
                  {t("incomplete Excel rows")}
                </strong>
                <p>
                  {t(
                    "These rows are missing a product code/name or a sale price in the file. Keep them as editable drafts with the Excel details. Add the missing name and price, then upload a photo or search for the exact model.",
                  )}
                </p>
                <label>
                  <input
                    type="checkbox"
                    checked={includeIncomplete}
                    onChange={(event) =>
                      setIncludeIncomplete(event.target.checked)
                    }
                  />{" "}
                  {t("Keep incomplete rows for editing")}
                </label>
                <details>
                  <summary>{t("View incomplete rows")}</summary>
                  {brochureAnalysis.incompleteProducts.map((product) => (
                    <p key={product.code}>
                      {t("Row")} {product.excelSource?.row} ·{" "}
                      {product.name === product.excelSource?.placeholderName
                        ? t("Missing product code and name in Excel")
                        : product.name}
                      {!(Number(product.sale) > 0)
                        ? ` · ${t("Missing sale price in Excel")}`
                        : ""}
                    </p>
                  ))}
                </details>
              </div>
            )}
          {analysis.discounted.length +
            analysis.withoutRegular.length +
            analysis.higher.length +
            analysis.unchanged.length ===
            0 &&
            !isBrochureImport && (
              <p className="cs-import-no-match" role="alert">
                {t(
                  "No catalog products matched these columns. Try another tab, header row, or code and sale-price columns.",
                )}
              </p>
            )}
          <div className="cs-import-results">
            <div className="cs-result-title">
              <h3>
                {t(
                  isBrochureImport
                    ? "Brochure products"
                    : "Matched price changes",
                )}
              </h3>
              <span>
                {isBrochureImport
                  ? ready.length
                  : analysis.discounted.length +
                    analysis.withoutRegular.length +
                    analysis.higher.length}{" "}
                {t(
                  analysis.discounted.length + analysis.higher.length === 1
                    ? "product"
                    : "products",
                )}
              </span>
            </div>
            {!isBrochureImport && analysis.discounted.length > 0 && (
              <div className="cs-import-group-label">
                {t("Lower than regular")} · {analysis.discounted.length}
              </div>
            )}
            <div className="cs-result-list">
              {(isBrochureImport
                ? ready
                : [...analysis.discounted, ...analysis.withoutRegular]
              )
                .slice(0, 100)
                .map((product: Product) => (
                  <div key={product.brochureBanner ? `banner-${product.brochurePage}-${product.code}` : product.code} className="cs-import-brochure-row">
                    {isBrochureImport && product.brochurePage && (
                      <span className="cs-import-position">
                        {product.brochurePage}.{product.brochureBanner ? `xxxx · ${t("Banner")}` : product.brochureOrder}
                      </span>
                    )}
                    <ImportPriceRow product={product} />
                    {isBrochureImport &&
                      (product.brochureVariants?.length ?? 0) > 1 && (
                        <small>
                          {product.brochureVariants?.length ?? 0} {t("colors")}
                        </small>
                      )}
                  </div>
                ))}
            </div>
            {!isBrochureImport && analysis.higher.length > 0 && (
              <div className="cs-import-higher">
                <div className="cs-result-title">
                  <h3>{t("Prices above regular")}</h3>
                  <span>
                    {analysis.higher.length} {t("need confirmation")}
                  </span>
                </div>
                <p>
                  {t(
                    "These new prices exceed the catalog price. Review them before including them in the campaign.",
                  )}
                </p>
                <div className="cs-result-list">
                  {analysis.higher.slice(0, 50).map((product: Product) => (
                    <ImportPriceRow
                      key={product.code}
                      product={product}
                      higher
                    />
                  ))}
                </div>
                <label className="cs-import-confirm-higher">
                  <input
                    type="checkbox"
                    checked={includeHigher}
                    onChange={(event) => setIncludeHigher(event.target.checked)}
                  />
                  <span>
                    {t(
                      "I confirm these higher prices and want to import them.",
                    )}
                  </span>
                </label>
              </div>
            )}
            {analysis.discounted.length > 100 || analysis.higher.length > 50 ? (
              <p className="cs-import-preview-limit">
                {t(
                  "Preview shortened. All matched products will still be imported.",
                )}
              </p>
            ) : null}
            {!isBrochureImport && analysis.unchanged.length > 0 && (
              <p className="cs-import-unchanged">
                {analysis.unchanged.length}{" "}
                {t(
                  analysis.unchanged.length === 1
                    ? "matched product has the same price as the catalog and will not be added."
                    : "matched products have the same price as the catalog and will not be added.",
                )}
              </p>
            )}
            {(isBrochureImport ? brochureAnalysis.skipped : analysis.skipped)
              .length > 0 && (
              <details className="cs-skipped" open>
                <summary>
                  {
                    (isBrochureImport
                      ? brochureAnalysis.skipped
                      : analysis.skipped
                    ).length
                  }{" "}
                  {t(
                    analysis.skipped.length === 1
                      ? "unmatched or invalid row — other products can still be imported"
                      : "unmatched or invalid rows — other products can still be imported",
                  )}
                </summary>
                <div>
                  {(isBrochureImport
                    ? brochureAnalysis.skipped
                    : analysis.skipped
                  )
                    .slice(0, 30)
                    .map((row) => (
                      <p key={row.row}>
                        {t("Row")} {row.row} · {row.code}: {t(row.reason)}
                      </p>
                    ))}
                  {(isBrochureImport
                    ? brochureAnalysis.skipped
                    : analysis.skipped
                  ).length > 30 && (
                    <p>
                      {t("And")}{" "}
                      {(isBrochureImport
                        ? brochureAnalysis.skipped
                        : analysis.skipped
                      ).length - 30}{" "}
                      {t("more.")}
                    </p>
                  )}
                </div>
              </details>
            )}
          </div>
          </>}
        </>
      )}
      {error && <p className="cs-error">{error}</p>}
      {!correctionsOnly && lookupError && <p className="cs-error">{lookupError}</p>}
      {!correctionsOnly && <p className="cs-control-help">
        {t(
          "Newly imported product photos are prepared with AI. Existing prepared images are reused; new processing may use credits.",
        )}
      </p>}
      <div className="cs-modal-actions">
        <Button onClick={onClose}>{t("Cancel")}</Button>
        <Button
          tone="primary"
          disabled={busy || checkingPhotos || (correctionsOnly ? !selectedCorrections.length : !ready.length || needsDecision)}
          onClick={async () => {
            if (correctionsOnly) {
              onApplyCorrections?.(correctionSheet, selectedCorrections);
              return;
            }
            const products = await lookup(ready);
            if (!products) return;
            onApply(
              products,
              isBrochureImport
                ? brochureAnalysis.skipped.length
                : analysis.skipped.length +
                    analysis.unchanged.length +
                    (includeHigher ? 0 : analysis.higher.length),
              isBrochureImport || showReplaceProducts
                ? {
                    brochureImport: isBrochureImport,
                    replaceCurrentProducts,
                    warnings: isBrochureImport ? brochureAnalysis.warnings : [],
                  }
                : null,
            );
          }}
        >
          {correctionsOnly ? `${t("Apply corrections")} (${selectedCorrections.length})` : needsDecision ? t("Review color choices above") : checkingPhotos ? t("Checking saved product photos…") : <>
            {t(replaceCurrentProducts ? "Replace with" : "Add")} {ready.length}{" "}
            {t(ready.length === 1 ? "product" : "products")} →
          </>}
        </Button>
      </div>
    </Modal>
  );
}

function PickerResult({
  product,
  selectedProduct,
  existing,
  onToggle,
  onPrice,
}: {
  product: Product;
  selectedProduct?: Product;
  existing: boolean;
  onToggle: (product: Product) => void;
  onPrice: (code: string, sale: string) => void;
}) {
  return (
    <div
      className={`cs-picker-result-wrap ${selectedProduct ? "selected" : ""}`}
    >
      <button
        className="cs-picker-result"
        type="button"
        disabled={existing || !(Number(product.regular) > 0)}
        onClick={() => onToggle(product)}
      >
        <div className="cs-mini-image">
          <ProductImage product={product} preferRemote />
        </div>
        <div>
          <strong>{product.name}</strong>
          <small>
            {product.brand} · {product.code}
          </small>
          <span>{product.subcategory}</span>
        </div>
        <b>{money(product.regular)} €</b>
        <i>{existing ? t("Added") : selectedProduct ? "✓" : "+"}</i>
      </button>
      {selectedProduct && (
        <div className="cs-picker-inline-price">
          <label>
            {t("New sale price")}{" "}
            <input
              type="number"
              min="0.01"
              max={product.regular ?? undefined}
              step="0.01"
              inputMode="decimal"
              placeholder={t("Enter price")}
              value={selectedProduct.sale}
              onChange={(event) => onPrice(product.code, event.target.value)}
            />
          </label>
          <span>
            {t("Regular")} {money(product.regular)} €
          </span>
          <strong className={validSale(selectedProduct) ? "valid" : ""}>
            {validSale(selectedProduct)
              ? `−${discount(selectedProduct.regular, selectedProduct.sale)}% · ${t("Save")} ${money(Number(selectedProduct.regular) - Number(selectedProduct.sale))} €`
              : selectedProduct.sale
                ? t("Price must be below regular")
                : t("Discount appears here")}
          </strong>
        </div>
      )}
    </div>
  );
}

export function ManualPicker({
  reusePhotos = false,
  catalog,
  existing,
  onApply,
  onClose,
}: {
  reusePhotos?: boolean;
  catalog: Product[];
  existing: Product[];
  onApply: (products: Product[]) => void;
  onClose: () => void;
}) {
  const { checkingPhotos, lookupError, lookup } = usePhotoLookup(reusePhotos);
  const [codeSearch, setCodeSearch] = useState("");
  const [detailSearch, setDetailSearch] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [categoryPath, setCategoryPath] = useState("");
  const [brand, setBrand] = useState("");
  const [selected, setSelected] = useState<Record<string, Product>>({});
  const [visibleCount, setVisibleCount] = useState(60);
  const delayedCode = useDeferredValue(codeSearch);
  const delayedDetails = useDeferredValue(detailSearch);
  const brands = useMemo(
    () =>
      [
        ...new Set(
          catalog
            .filter(
              (p: Product) =>
                !categoryPath ||
                productCategoryPath(p) === categoryPath ||
                productCategoryPath(p).startsWith(`${categoryPath} > `),
            )
            .map((p) => p.brand)
            .filter((value): value is string => Boolean(value)),
        ),
      ].sort(),
    [catalog, categoryPath],
  );
  const matches = useMemo(
    () =>
      searchProducts(
        catalog.filter(
          (p: Product) =>
            (!delayedCode ||
              normalize(p.code)
                .replace(/\s/g, "")
                .includes(normalize(delayedCode).replace(/\s/g, ""))) &&
            (!categoryPath ||
              productCategoryPath(p) === categoryPath ||
              productCategoryPath(p).startsWith(`${categoryPath} > `)) &&
            (!brand || p.brand === brand),
        ),
        delayedDetails,
      ),
    [catalog, delayedCode, delayedDetails, categoryPath, brand],
  );
  const visibleMatches = matches.slice(0, visibleCount);
  const existingCodes = useMemo(
    () => new Set(existing.map((p) => p.code)),
    [existing],
  );
  const selectedList = Object.values(selected);
  function toggle(product: Product) {
    setSelected((current) => {
      const copy = { ...current };
      if (copy[product.code]) delete copy[product.code];
      else copy[product.code] = { ...product, sale: "", source: "manual" };
      return copy;
    });
  }
  function setPrice(code: string, sale: string) {
    setSelected((current) => {
      const product = current[code];
      return product ? { ...current, [code]: { ...product, sale } } : current;
    });
  }
  const [decisions, setDecisions] = useState<Record<string, FinishDecision>>({});
  const pickerColors = usePickerColors();
  const { reviews, products: priced } = useMemo(() =>
    catalogFinishReview(Object.values(selected).filter(validSale), decisions), [selected, decisions]);
  const ready = pickerColors.apply(priced);
  const needsDecision = reviews.some(review => needsFinishDecision(review, decisions[review.key]));
  return (
    <Modal
      title={t("Select products")}
      kicker={t("MANUAL SELECTION")}
      onClose={onClose}
      wide
    >
      <div className="cs-picker-layout">
        <div className="cs-picker-search">
          <div className="cs-search-pair">
            <Field label={t("Search by code")}>
              <input
                autoFocus
                type="search"
                value={codeSearch}
                onChange={(event) => {
                  setCodeSearch(event.target.value);
                  setVisibleCount(60);
                }}
                placeholder={t("Type any part of a code…")}
              />
            </Field>
            <Field label={t("Search name, brand or details")}>
              <input
                type="search"
                value={detailSearch}
                onChange={(event) => {
                  setDetailSearch(event.target.value);
                  setVisibleCount(60);
                }}
                placeholder={t("Find products instantly…")}
              />
            </Field>
          </div>
          <div className="cs-manual-filter-row">
            <CategoryTreeSelect
              catalog={catalog}
              category={category}
              subcategory={subcategory}
              categoryPath={categoryPath}
              onPathChange={setCategoryPath}
              onChange={(
                nextCategory: React.SetStateAction<string>,
                nextSubcategory: React.SetStateAction<string>,
              ) => {
                setCategory(nextCategory);
                setSubcategory(nextSubcategory);
                setBrand("");
                setVisibleCount(60);
              }}
            />
            <FilterSelect
              label={t("Brand")}
              value={brand}
              onChange={(value: React.SetStateAction<string>) => {
                setBrand(value);
                setVisibleCount(60);
              }}
              options={[
                { value: "", label: t("All brands") },
                ...brands.map((value) => ({ value, label: value })),
              ]}
            />
          </div>
          <div className="cs-picker-count">
            {visibleMatches.length} {t("of")} {matches.length}{" "}
            {t("products shown")}
          </div>
          <div className="cs-picker-results">
            {visibleMatches.map((product: Product) => (
              <PickerResult
                key={product.code}
                product={product}
                selectedProduct={selected[product.code]}
                existing={existingCodes.has(product.code)}
                onToggle={toggle}
                onPrice={setPrice}
              />
            ))}
            {matches.length === 0 && (
              <div className="cs-empty-mini">
                {t("No matching products. Try another code or filter.")}
              </div>
            )}
            {matches.length > visibleCount && (
              <div className="cs-picker-more">
                <Button onClick={() => setVisibleCount((value) => value + 60)}>
                  {t("Show more products")} ↓
                </Button>
              </div>
            )}
          </div>
        </div>
        <aside className="cs-picker-selected">
          <div className="cs-result-title">
            <h3>{t("Selected")}</h3>
            <span>
              {selectedList.length} {t("products")}
            </span>
          </div>
          <p>
            {t(
              "Enter a sale price for each item. The discount updates immediately.",
            )}
          </p>
          {selectedList.length === 0 && (
            <div className="cs-empty-mini">
              {t("Choose products from the left to prepare their prices.")}
            </div>
          )}
          <PickerColorChoices products={ready} onChange={pickerColors.edit} />
          <div className="cs-selected-list">
            {reviews.map(review => (
              <FinishChoices manual key={review.key} review={review} decision={decisions[review.key]}
                setDecisions={setDecisions} />
            ))}
            {selectedList.map((product: Product) => (
              <div className="cs-selected-item" key={product.code}>
                <div className="cs-selected-title">
                  <span>
                    {product.brand} · {product.code}
                    <strong>{product.name}</strong>
                  </span>
                  <button
                    type="button"
                    aria-label={`${t("Unselect")} ${product.name}`}
                    onClick={() => toggle(product)}
                  >
                    ×
                  </button>
                </div>
                <div className="cs-selected-prices">
                  <span>
                    {t("Regular")} <b>{money(product.regular)} €</b>
                  </span>
                  <label>
                    {t("Sale price")}
                    <input
                      type="number"
                      min="0.01"
                      max={product.regular ?? undefined}
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={product.sale}
                      onChange={(event) =>
                        setSelected((current) => ({
                          ...current,
                          [product.code]: {
                            ...product,
                            ...current[product.code],
                            sale: event.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                  <b
                    className={
                      validSale(product)
                        ? "cs-discount-valid"
                        : "cs-discount-empty"
                    }
                  >
                    {validSale(product)
                      ? `−${discount(product.regular, product.sale)}%`
                      : "—"}
                  </b>
                </div>
                {product.sale && !validSale(product) && (
                  <small className="cs-error">
                    {t("Sale price must be below regular price.")}
                  </small>
                )}
              </div>
            ))}
          </div>
        </aside>
      </div>
      {lookupError && <p className="cs-error">{lookupError}</p>}
      <div className="cs-modal-actions">
        <span className="cs-modal-note">
          {ready.length} {t("priced and ready")}
        </span>
        <Button onClick={onClose}>{t("Cancel")}</Button>
        <Button
          tone="primary"
          disabled={!ready.length || checkingPhotos || needsDecision}
          onClick={async () => {
            const products = await lookup(ready);
            if (products) onApply(products);
          }}
        >
          {checkingPhotos ? t("Checking saved product photos…") : <>
            {t("Add")} {ready.length} {t("products")} →
          </>}
        </Button>
      </div>
    </Modal>
  );
}

export function Details({
  canLoadCatalogPhotos = true,
  product: originalProduct,
  campaign,
  onAppearanceChange,
  onProductChange,
  onImageEdit,
  onRemoveProduct,
  onClose,
  focusDetailKey,
  artworkId,
}: {
  focusDetailKey?: string;
  artworkId?: string;
  canLoadCatalogPhotos?: boolean;
  product: Product;
  campaign?: Campaign;
  onAppearanceChange?: (
    field: "offerStyle" | "priceStyle" | "savingMode",
    value: string,
  ) => void;
  onProductChange?: (
    field: keyof Product | Partial<Product>,
    value?: Product[keyof Product],
  ) => void;
  onImageEdit?: () => void;
  onRemoveProduct?: () => void;
  onClose: () => void;
}) {
  const [productUrlDraft, setProductUrlDraft] = useState(
    originalProduct.url || "",
  );
  useEffect(() => {
    setProductUrlDraft(originalProduct.url || "");
  }, [originalProduct.code, originalProduct.url]);
  const invalidProductUrl =
    Boolean(productUrlDraft.trim()) && !neptunProductUrl(productUrlDraft);
  useEffect(() => {
    if (!focusDetailKey || artworkId) return;
    const frame = requestAnimationFrame(() => {
      if (focusDetailKey === "__artwork") {
        const section = document.querySelector<HTMLDetailsElement>(
          "[data-product-artwork-editor]",
        );
        if (section) {
          section.open = true;
          section.scrollIntoView?.({ block: "center" });
          (
            section.querySelector<HTMLElement>(".np-upload-button") ||
            section.querySelector<HTMLElement>("summary")
          )?.focus();
        }
        return;
      }
      const rows = [
        ...document.querySelectorAll<HTMLElement>("[data-detail-editor-key]"),
      ];
      const row = rows.find(
        (element) => element.dataset.detailEditorKey === focusDetailKey,
      );
      const field = row?.querySelector<HTMLButtonElement>(
        ".cs-detail-row-edit",
      );
      if (row && field) {
        row?.scrollIntoView?.({ block: "center" });
        field.focus();
        return;
      }
      const textarea = document.querySelector<HTMLTextAreaElement>(
        "[data-brochure-details-editor]",
      );
      if (textarea) {
        const entries = savedDetailEntries(originalProduct) || [];
        const index = entries.findIndex(
          ([key]) => String(key) === focusDetailKey,
        );
        const lines = textarea.value.split("\n"),
          start = lines
            .slice(0, Math.max(0, index))
            .reduce((length, line) => length + line.length + 1, 0);
        textarea.scrollIntoView?.({ block: "center" });
        textarea.focus();
        textarea.setSelectionRange(
          start,
          start + (lines[Math.max(0, index)]?.length || 0),
        );
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [artworkId, focusDetailKey, originalProduct.code]);
  const catalogPhotos = useCatalogPhotos(
    originalProduct.catalogMissing || !canLoadCatalogPhotos
      ? undefined
      : originalProduct,
  );
  const product = onProductChange
    ? originalProduct
    : catalogPhotos.product || originalProduct;
  const worksheetBrand = product.excelSource?.preserveWorksheet
    ? product.excelSource.sheetBrand || "" : undefined;
  const catalogBrand = product.excelSource?.catalogBrand || catalogPhotos.product?.brand;
  const displayedBrand = brochureBrandName(product);
  const useCatalogBrand = Boolean(worksheetBrand !== undefined && catalogBrand &&
    normalize(catalogBrand) !== normalize(worksheetBrand) &&
    normalize(displayedBrand) === normalize(catalogBrand));
  const website = productWebsiteLink(product.url);
  const specs = Object.entries(displaySpecs(product)).filter(
    ([, value]) => value,
  );
  const savedSpecs =
    isMobilePhone(product) && !isAppleProduct(product)
      ? mobileDetailEntries(product)
      : isAirConditioner(product)
        ? conditionerDetailEntries(product)
        : Object.entries(displaySpecs(product));
  const warranty = warrantyText(product.warranty, getLanguage());
  const selectedSavingMode = campaign
    ? savingModeFor(campaign, product)
    : "amount";
  const savedAmount = Number(product.regular) - Number(product.sale);
  const savedPercent = discount(product.regular, product.sale);
  return (
    <Modal
      title={t("Product details")}
      kicker={`${product.brand || "PRODUCT"} · ${product.code}`}
      onClose={onClose}
      wide
    >
      <div
        className={`np-product-detail ${onProductChange ? "cs-product-detail-editor" : ""}`}
      >
        {onProductChange && (
          <aside className="cs-detail-preview-column">
            <ProductDetailLivePreview product={product} campaign={campaign} />
            {onImageEdit && (
              <Button onClick={onImageEdit}>{t("Change image")}</Button>
            )}
            <details className="cs-detail-photo-gallery">
              <summary>{t("Product photos")}</summary>
              <ProductGallery
                product={originalProduct}
                catalogProduct={catalogPhotos.product}
                loading={catalogPhotos.loading}
                onRetry={catalogPhotos.error ? catalogPhotos.retry : undefined}
              />
            </details>
          </aside>
        )}
        <div className="cs-detail-main">
          <div className="cs-detail-layout">
            {!onProductChange && (
              <div className="cs-detail-image">
                <MissingCatalogNotice
                  product={product}
                  onUploadImage={onImageEdit || undefined}
                />
                <ProductGallery
                  product={originalProduct}
                  catalogProduct={catalogPhotos.product}
                  loading={catalogPhotos.loading}
                  onRetry={
                    catalogPhotos.error ? catalogPhotos.retry : undefined
                  }
                />
                {onImageEdit && (
                  <Button onClick={onImageEdit}>{t("Change image")}</Button>
                )}
              </div>
            )}
            <div className="cs-detail-copy">
              <span className="np-product-category">
                {product.categoryPath ||
                  [
                    ...new Set(
                      [product.category, product.subcategory].filter(Boolean),
                    ),
                  ].join(" / ")}
              </span>
              {onProductChange ? (
                <div className="cs-detail-edit-fields">
                  <Field label={t("Brand shown in brochure")}>
                    <input
                      value={displayedBrand}
                      onChange={(event) =>
                        onProductChange("brand", event.target.value)
                      }
                    />
                  </Field>
                  {worksheetBrand !== undefined && catalogBrand && (
                    <label className="cs-excel-catalog-brand">
                      <input
                        type="checkbox"
                        checked={useCatalogBrand}
                        disabled={normalize(worksheetBrand) === normalize(catalogBrand)}
                        onChange={(event) => onProductChange({
                          brand: event.target.checked ? catalogBrand : worksheetBrand,
                          brochureBrandManual: true,
                          brandLogo: undefined,
                          brandImageUrl: undefined,
                        })}
                      />
                      <span>{t("Use catalog brand")} · {catalogBrand}</span>
                      <small>{t("Excel brand")} · {worksheetBrand || "—"}</small>
                    </label>
                  )}
                  <Field label={t("Product name shown in brochure")}>
                    <input
                      value={product.name || ""}
                      onChange={(event) =>
                        onProductChange("name", event.target.value)
                      }
                    />
                  </Field>
                  <Field label={t("Warranty shown in brochure")}>
                    <input
                      value={product.warranty || ""}
                      onChange={(event) =>
                        onProductChange("warranty", event.target.value)
                      }
                      placeholder="2 vite"
                    />
                  </Field>
                  <Field label={t("Neptun product link")}>
                    <input
                      type="url"
                      value={productUrlDraft}
                      placeholder="https://www.neptun-ks.com/..."
                      aria-label={t("Neptun product link")}
                      aria-invalid={invalidProductUrl}
                      aria-describedby="neptun-product-link-hint"
                      onChange={(event) =>
                        setProductUrlDraft(event.target.value)
                      }
                      onBlur={() => {
                        if (invalidProductUrl) return;
                        const url = neptunProductUrl(productUrlDraft) || "";
                        setProductUrlDraft(url);
                        if (url !== (product.url || ""))
                          onProductChange("url", url);
                      }}
                    />
                    <small id="neptun-product-link-hint">
                      {t(
                        invalidProductUrl
                          ? "Enter a valid Neptun product page link."
                          : "Paste the exact product page to make this product clickable in the PDF.",
                      )}
                    </small>
                  </Field>
                </div>
              ) : (
                <h3>{product.name}</h3>
              )}
              <div className="np-product-meta">
                {product.brand && <span>{product.brand}</span>}
                <span>
                  {t("Product code")}: {product.code}
                </span>
                {product.sourceMissing && <span>{t("Saved in catalog")}</span>}
              </div>
              {warranty && (
                <p className="cs-detail-warranty">
                  <b>{t("Warranty")}</b> · {warranty}
                </p>
              )}
              <div className="cs-detail-prices">
                <span>
                  {t("Regular price")}{" "}
                  <b>
                    {hasRegularPrice(product)
                      ? `${money(product.regular)} €`
                      : "—"}
                  </b>
                </span>
                {Number(product.sale) > 0 && (
                  <>
                    <span>
                      {t("Sale price")} <strong>{money(product.sale)} €</strong>
                    </span>
                    {validSale(product) ? (
                      <span className="cs-detail-discount">
                        {selectedSavingMode === "percentage"
                          ? t("Discount %")
                          : t("Save €")}
                        <b>
                          {selectedSavingMode === "percentage"
                            ? `${savedPercent}%`
                            : `${money(savedAmount)} €`}
                        </b>
                      </span>
                    ) : hasRegularPrice(product) &&
                      Number(product.sale) > Number(product.regular) ? (
                      <span className="cs-detail-discount higher">
                        −
                        {Math.round(
                          (Number(product.sale) / Number(product.regular) - 1) *
                            100,
                        )}
                        % · {t("Above regular")}{" "}
                        {money(Number(product.sale) - Number(product.regular))}{" "}
                        €
                        {!product.confirmedAboveRegular &&
                          ` · ${t("Needs confirmation")}`}
                      </span>
                    ) : null}
                  </>
                )}
              </div>
              {website && (
                <a
                  className="np-product-website"
                  href={website.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M11 3h6v6M17 3l-8 8M8 4H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4" />
                  </svg>
                  {website.host === "neptun-ks.com"
                    ? t("View on neptun-ks.com ↗")
                    : `${t("View on website")} · ${website.host}`}
                </a>
              )}
              {!onProductChange && (
                <ProductInformation
                  key={product.code}
                  description={product.description}
                  specs={specs}
                />
              )}
              {campaign && onAppearanceChange && (
                <div className="cs-detail-saving-picker">
                  <strong>{t("Savings badge in brochure")}</strong>
                  <small>
                    {t(
                      "Choose how this product's saving appears on the cover and inside pages.",
                    )}
                  </small>
                  <div role="group" aria-label={t("Savings badge in brochure")}>
                    <button
                      type="button"
                      className={
                        selectedSavingMode === "amount" ? "chosen" : ""
                      }
                      aria-pressed={selectedSavingMode === "amount"}
                      disabled={!validSale(product)}
                      onClick={() => onAppearanceChange("savingMode", "amount")}
                    >
                      <span>{t("Save €")}</span>
                      <b>
                        {validSale(product) ? `${money(savedAmount)} €` : "—"}
                      </b>
                    </button>
                    <button
                      type="button"
                      className={
                        selectedSavingMode === "percentage" ? "chosen" : ""
                      }
                      aria-pressed={selectedSavingMode === "percentage"}
                      disabled={!validSale(product)}
                      onClick={() =>
                        onAppearanceChange("savingMode", "percentage")
                      }
                    >
                      <span>{t("Discount %")}</span>
                      <b>{validSale(product) ? `${savedPercent}%` : "—"}</b>
                    </button>
                  </div>
                </div>
              )}
              {onProductChange && (
                <>
                  <h4>{t("Description")}</h4>
                  <textarea
                    className="cs-detail-description-edit"
                    rows={4}
                    value={product.description || ""}
                    onChange={(event) =>
                      onProductChange("description", event.target.value)
                    }
                    aria-label={t("Description")}
                  />
                </>
              )}
            </div>
          </div>
          {onProductChange && (
            <div className="cs-spec-edit">
              <InchValueFields
                product={product}
                anchored={campaign?.brochureWorkflowVersion === 1}
                onChange={onProductChange}
              />
              <details
                className="cs-detail-appearance"
                name="product-extra-settings"
              >
                <summary>{t("Position & size")}</summary>
                <ProductLayoutControls
                  campaign={campaign || {}}
                  product={product}
                  onChange={onProductChange}
                />
              </details>
              <details
                data-product-artwork-editor
                className="cs-detail-appearance"
                name="product-extra-settings"
              >
                <summary>{t("Product images and feature badges")}</summary>
                <ProductArtworkControls
                  key={artworkId}
                  initialEditingId={artworkId}
                  campaign={campaign}
                  product={product}
                  onChange={onProductChange}
                />
              </details>
              <BundleOfferControls
                product={product}
                campaign={campaign}
                onChange={onProductChange}
              />
              <DetailsPlacementChoices
                value={defaultProductDetailPlacement(product, campaign || {})}
                onChange={(value) => onProductChange("detailPlacement", value)}
              />
              <ProductDetailRows
                campaign={campaign}
                product={product}
                entries={savedSpecs}
                onChange={onProductChange}
              />
            </div>
          )}
          {campaign && onAppearanceChange && (
            <details
              className="cs-detail-appearance"
              name="product-extra-settings"
            >
              <summary>{t("Offer card style for this product")}</summary>
              <p>
                {t(
                  "Override the campaign look for this product, or keep the campaign default.",
                )}
              </p>
              <OfferStyleControls
                inherit
                scope="product"
                styleValue={product.offerStyle || ""}
                savingValue={product.savingMode || ""}
                inheritedStyle={campaign.offerStyle || "current"}
                inheritedSaving={savingModeFor(campaign, {
                  ...product,
                  savingMode: "",
                })}
                savingInheritLabel="Use category or campaign default"
                showSaving={false}
                onStyleChange={(value) =>
                  onAppearanceChange("offerStyle", value)
                }
                onSavingChange={(value) =>
                  onAppearanceChange("savingMode", value)
                }
              />
            </details>
          )}
        </div>
      </div>
      {onRemoveProduct && (
        <div className="cs-modal-actions">
          <Button onClick={onRemoveProduct}>
            <EditorIcon name="trash" /> {t("Remove product")}
          </Button>
        </div>
      )}
    </Modal>
  );
}
