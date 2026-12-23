import { bannerPriceSources, withBannerPrice } from "./bannerPricing";
import { createPortal } from "react-dom";
import { blackFridayStoresContent, blackFridayStoresPageContent } from "./blackFridayStores";
import { brandLogoRenderMode } from "./brandLogoAppearance";
import { placedBrandLogo } from "./campaignBrandLogos";
import {
  isBlackFridayBrochure,
  isBlackCollectionBrochure,
  blackFridayFrames,
  blackFridayReference,
  type BlackFridayFrame,
} from "./blackFridayDesign";
import {
  BlackFridayDetailContent,
  blackFridayDetail,
  blackFridayDetailStyle,
} from "./BlackFridayDetails";
import { BlackFridayPage } from "./BlackFridayPage";
import {
  AppleOfferBranding,
  ApplePageBranding,
  allAppleProducts,
} from "./ApplePageBranding";
import { bannerOfferPlacement, bannerOffers, fitCoverBelowBanners, pageBannerProductStyle } from "./pageBanners";
import { neptunProductUrl } from "../products/productUrls";
import { BannerImage } from "./PageBannerFields";
import {
  campaignForPageAppearance,
  hasPageAppearance,
  pageAppearanceStyle,
  pageAppearanceFor,
} from "./pageAppearance";
import { PageAppearanceFilters } from "./PageAppearanceFilters";
import "../../styles/page-appearance.css";
import { EditorIcon } from "./EditorIcon";
import { useImagePicker } from "./ImagePickerProvider";
import { PageDecorations, type PageDecorationChange } from "./PageDecorations";
import { isOctoberBrochure, OCTOBER_ASSETS } from "./octoberDesign";
import { useExtraProductImage } from "./ExtraProductImage";
import { ActionMenu } from "./ActionMenu";
import { ImageCornerHandles } from "./ImageCornerHandles";
import {
  normalizeLegacyInstallmentCount,
  productInstallmentAmount,
  productInstallmentCount,
} from "./productInstallment";
import {
  CornerHandles,
  resizeFromCorner,
  type ResizeCorner,
} from "./resizeCorners";
import { inlineText } from "./inlineText";
import { useSavingsToggle, nextSavingMode, useProductQuickEdit } from "./InlinePriceEditor";
import { COVER_OPTIONS } from "../settings/options";
import { stableMeasurement } from "./layoutObservation";
import { logoForBackground } from "../settings/logo-rules";
import {
  NeptunCoverLogo,
  builtinCoverLogo,
  neptunCoverTaglinePlacement,
} from "./NeptunCoverLogo";
import {
  defaultPhotoPlacement,
  defaultDetailFill,
  defaultRegionScale,
  productDesignFor,
  productGridStyle,
  productTypographyStyle,
} from "../settings/product-design-defaults";
import "../../styles/product-design-defaults.css";
import type { CampaignAssetChange } from "./CampaignAssetArtwork";
import { CampaignAssetArtwork } from "./CampaignAssetArtwork";
import { ProductBrandArtwork } from "./ProductBrandArtwork";
import {
  ReferenceFooterPayment,
  ReferenceFooterValidity,
} from "./ReferenceFooterText";
import "../../styles/classic-cover-reference.css";
import "../../styles/brochure-product-workspace.css";
import {
  coverTextColor,
  coverMessageVisible,
  isFeaturedCoverProduct,
} from "./coverPresentation";
import {
  visibleContact,
  visibleStoreLines,
  iconVisible,
  iconSource,
} from "../settings/brochure-display";
import type {
  Artwork,
  Campaign,
  Product,
  Placement,
  Settings,
  Box,
} from "../../domain/models";
import type { BrochurePage } from "./campaignPages";
import type { CoverElementProps } from "./CoverElement";
import type { PageArtworkProps } from "./PageArtwork";
import type { CompactStoresFooterProps } from "./CompactStoresFooter";
import type { StoresElementProps } from "./StoresElement";
import React from "react";
import {
  coverProducts,
  isFeaturedProductCollection,
  splitPages,
} from "./campaignPages";
import {
  displaySpecs,
  hasEditableScreen,
  isTelevision,
  otherScreenInches,
  otherScreenKind,
  tvScreenInches,
} from "./tvSpecs";
import { isWarrantyDetail, productWarranty } from "./warranty";
import { productColors } from "./colors";
import { BundleVariantColors } from "./BundleVariantColors";
import { ProductColorEditor } from "./ProductColorControls";
import { offerStyleFor, savingModeFor } from "./offerStyles";
import { t } from "./i18n";
import { MissingCatalogNotice } from "./MissingCatalogNotice";
import { hasExcelOfferPrice, hasRegularPrice } from "./missingCatalog";
import { BundleBrandArtwork } from "./BundleBrandArtwork";
import {
  pageBackgroundColor,
  pageBackgroundFill,
  pageBackgroundImage,
  pageBackgroundContrastColor,
  pageBackgroundReadability,
} from "./pageBackground";
import {
  backgroundReadability,
  backgroundReadabilityStyle,
} from "./backgroundContrast";
import { NeptunWordmark } from "./NeptunWordmark";
import { BannerBackgroundTarget, CoverBackgroundArtwork, PageArtwork } from "./PageArtwork";
import { coverBackgroundLayer } from "./coverBackgroundLayer";
import { CoverElement } from "./CoverElement";
import {
  coverElementPlacement,
  coverGradientFill,
  coverProductPlacements,
  collectionCoverHeaderPlacement,
  coverProductDensity,
  coverRibbonColors,
  repairAutomaticCollectionCoverLayout,
} from "./coverElements";
import {
  cardSize,
  centeredProductRows,
  occupiedProductRows,
  mixedProductRows,
  PRODUCT_PAGE_SIDE_INSET,
  layoutGrid,
  BROCHURE_LAYOUTS,
  templatePageIndex,
} from "./brochureLayout";
import { ReferencePriceCard } from "./ReferencePriceCard";
import { productCardLayoutStyle } from "./productGroupLayout";
import { ONLINE_SAVINGS_TEXT, usesOnlineSavingsCircle } from "./savingsBadgeAppearance";
import {
  brochureSavingsFrameWidth,
  RedReferencePrice,
  RedReferenceSavings,
  SavingsCircleArtwork,
} from "./RedReferencePrice";
import { visibleOptionalProductDetails } from "./optionalProductDetails";
import {
  usesRedReferencePrice,
  usesBlueReferencePrice,
  isAppleProduct,
} from "./priceDesign";
import { EditableScreenAnnotation } from "./EditableScreenAnnotation";
import { ProductArtworkLayer } from "./ProductArtworkLayer";
import { hasManualBrochureOffset, measureWithoutRotation, updateRotatedElementStyle, useBrochureRotation } from "./brochureRotation";
import { ApplePhotoClearance, hasManualApplePhotoPlacement } from "./ApplePhotoClearance";
import { DefaultSavingsClearance } from "./DefaultSavingsClearance";
import { screenGeometryImageUrl } from "./tvWallpaperFit";
import { screenArtworkFit } from "./screenArtworkFit";
import "../../styles/tv-wallpaper-fit.css";
import {
  ProductNameDivider,
  materializeProductNameAlignment,
} from "./ProductNameDivider";
import { isBundleOffer } from "./productBundles";
import { LargeBundleOffer } from "./LargeBundleOffer";
import { isLargeBundleOffer } from "./largeBundleLayout";
import { bundleMemberText } from "./bundleMemberCopy";
import { detailCountLabel, detailPlainText, manuallyEditedDetail, savedDetailEntries } from "./detailFacts";
import { worksheetDetailKeys, showProductColors } from "./worksheetDisplay";
import { excelDetailCell } from "./excelDetailText";
import { isScalarDetail } from "./detailTypography";
import { hasApplePhotos, isDishwasher, usesSharedProductDefaults } from "./productTypes";
import { DetailContent, DetailText, FittedDetailValue } from "./DetailContent";
import { formatDetailTextCase } from "./detailTextCase";
import { ProductDetailBlock } from "./ProductDetailBlock";
import {
  defaultProductDetailPlacement,
  isMemoryDetail,
  isMobilePhone,
  mobileDetailEntries,
} from "./mobileDetails";
import {
  deleteDisplayedDetail,
  brochureVisibleDetailEntries,
  AUTOMATIC_BROCHURE_DETAILS,
  brochureDefaultDetailEntries,
  editDisplayedDetail,
} from "./detailRows";
import { useProductImageFit } from "./useProductImageFit";
import { isGroomingPhoto, productPhotoWithoutPlainBackdrop } from "./productPhotoBackdrop";
import {
  conditionerDetailEntries,
  defaultInverterRows,
  defaultFilledDetail,
  conditionerHeadlineDetails,
} from "./conditionerDetails";
import { applianceDetailEntries, isWashingMachine } from "./applianceDetails";
import { supportsCapacityLabel } from "./optionalProductLabels";
import { brochureProductName } from "./brochureCopy";
import { isCatalogAppliance } from "./applianceCatalogPhotos";
import { autoWifiBadge, effectiveProductArtworks, isAirConditioner, wifiClearanceRatio } from "./productArtwork";
import { tvInchesEmbedded } from "./imageReview";
import { StoresElement } from "./StoresElement";
import { CompactStoresFooter } from "./CompactStoresFooter";
import {
  storePageEntries,
  storePlacement,
  storesPageIsLight,
  isReferenceStoresDesign,
  storesReferencePlacement,
  storesHeadingPlacement,
} from "./storesDesign";
import {
  compactStoresFooterHeight,
  compactStoresFooterScale,
  hasCompactStoresFooter,
} from "./storesSelection";
import defaultStores from "../../config/stores.defaults.json";
import "../../styles/mobile-details.css";
import "../../styles/brochure-detail-strip.css";
import "../../styles/background-readability.css";
import "../../styles/brochure-october.css";
import "../../styles/brand-logo-appearance.css";
import "../../styles/blue-reference-layout.css";
import {
  blueReferenceDetailGroups,
  removeBlueReferenceDetailGroup,
} from "./blueReferenceDetails";
import { BlueReferenceDetailAlignment } from "./BlueReferenceDetailAlignment";
import { BlueReferenceRowCopyAlignment } from "./BlueReferenceRowCopyAlignment";
import {
  containedPhotoBox,
  visibleImageBounds,
  televisionScreenBox,
  detectedTelevisionScreenBox,
  televisionScreenForAnnotation,
} from "./screenGeometry";
import {
  televisionAnnotationBaseBox,
  phoneAnnotationBaseBox,
  monitorAnnotationBaseBox,
  deviceAnnotationBox,
  usesPhoneCornerAnnotation,
} from "./screenAnnotationGeometry";
import { normalize } from "./utils";
import { brochureFormatStyle, CANONICAL_BROCHURE_RATIO } from "./brochureFormat";
import {
  brochureColorVariantCampaign,
  brochureColorVariantProducts,
  worksheetColorGroup,
} from "./campaignColorVariants";
import { formatDates } from "./brochureDates";
import {
  driloninDesign,
  driloninCoverArtwork,
  driloninProductArtworks,
  isDriloninAppleArtwork,
  monthlyCoverArtwork,
  withoutInheritedMonthlyDates,
} from "./driloninPresets";
import "../../styles/drilonin-brochures.css";
import "../../styles/compact-brochure-details.css";
import { BrochureFormatFrame } from "./BrochureFormatFrame";
import { bannerPlacementTransform, useBannerPlacement } from "./useBannerPlacement";

export const LAYOUTS = BROCHURE_LAYOUTS;

export const money = (value: Product["sale"] | Product["regular"]) =>
  Number(value || 0).toLocaleString("de-DE", {
    minimumFractionDigits: Number(value || 0) % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export const discount = (regular: Product["regular"], sale: Product["sale"]) =>
  Number(regular) > 0 && Number(sale) > 0 && Number(sale) < Number(regular)
    ? Math.round((1 - Number(sale) / Number(regular)) * 100)
    : 0;
export const validSale = (item: Partial<Product>) =>
  Number(item.sale) > 0 && Number(item.regular) > Number(item.sale);
export const confirmedHigherPrice = (item: Partial<Product>) =>
  Number(item.regular) > 0 &&
  Number(item.sale) > Number(item.regular) &&
  item.confirmedAboveRegular === true;
export const validOffer = (item: Partial<Product>) =>
  item.excelSource?.placeholderName &&
  item.excelSource.placeholderName === item.name
    ? false
    : validSale(item) || confirmedHigherPrice(item) || hasExcelOfferPrice(item);
export const DEFAULT_PAYMENT_TEXT = "Paguan deri në 12 këste me 0% interes.";
export const installmentCount = (campaign: Pick<Campaign, "installments">) =>
  normalizeLegacyInstallmentCount(campaign.installments);
export const paymentTextFor = (
  campaign: Pick<Campaign, "paymentText" | "installments" | "brochureFooter">,
) =>
  campaign.paymentText?.trim() &&
  campaign.paymentText.trim() !== DEFAULT_PAYMENT_TEXT
    ? campaign.paymentText.trim()
    : `${campaign.brochureFooter?.style === "reference" || campaign.brochureFooter?.fadeEnd ? "Paguani" : "Paguan"} deri në ${installmentCount(campaign)} këste me 0% interes.`;
/** Selectable styles contain only logo-free artwork. Legacy photo remains render-only. */
export const COVER_TEMPLATES = COVER_OPTIONS.map(({ image, ...option }) => ({
  ...option,
  preview: image,
}));
export const PRICE_LOGOS = [
  {
    id: "wordmark",
    label: "haPPy wordmark",
    src: "/api/assets/legacy/assets/happy-price-wordmark.png",
  },
  {
    id: "symbol",
    label: "haPPy with symbol",
    src: "/api/assets/legacy/assets/happy-price-symbol.png",
  },
];

export function priceLogoSource(campaign: Campaign) {
  if (campaign.priceLogo === "custom" && campaign.customPriceLogo)
    return campaign.customPriceLogo;
  return (
    PRICE_LOGOS.find((item) => item.id === campaign.priceLogo)?.src ||
    "/api/assets/legacy/assets/happy-price-symbol.png"
  );
}
export const BROCHURE_ASSETS = [
  { id: "neptun", label: "NEPTUN logo", src: "/api/assets/app/logo" },
  {
    id: "coverBand",
    label: "UUU / hajde! band",
    src: "/api/assets/legacy/assets/uuu-hajde-band.png",
  },
  {
    id: "bestbuy",
    label: "BestBuy Award",
    src: "/brochure-presets/october/bestbuy.png",
    crop: "",
  },
  {
    id: "qudal",
    label: "QUDAL medal",
    src: "/brochure-presets/october/qudal.png",
    crop: "",
  },
  {
    id: "service",
    label: "Elektro-Servis",
    src: "/api/assets/legacy/assets/elektro-servis-kosova.png",
    lightSrc: "/api/assets/legacy/assets/elektro-servis-color.svg",
  },
  {
    id: "balfin",
    label: "BALFIN Group",
    src: "/api/assets/legacy/assets/part-of-balfin-group.png",
    lightSrc: "/api/assets/legacy/assets/part-of-balfin-color.png",
  },
  {
    id: "storesHajde",
    label: "Stores page hajde!",
    src: "/api/assets/legacy/assets/stores-hajde-logo.png",
    lightSrc: "/api/assets/legacy/assets/stores-hajde-color.png",
  },
];

export function brochureAssetSource(
  campaign: Campaign,
  id: string,
  light = storesPageIsLight(campaign),
) {
  const asset = BROCHURE_ASSETS.find((item) => item.id === id);
  const fallback =
    campaign.brandAssets?.[id] ||
    (id === "neptun" && campaign.neptunLogoOption === "framed"
      ? "/api/assets/legacy/assets/neptun-logo-framed.png"
      : "") ||
    (light && asset?.lightSrc) ||
    asset?.src ||
    "";
  return id === "neptun"
    ? logoForBackground(
        campaign,
        "stores",
        pageBackgroundColor(campaign, "stores"),
        fallback,
        light,
      )
    : fallback;
}

export { coverProducts, splitPages } from "./campaignPages";

function Mark({
  campaign,
  dark = false,
  showTagline = true,
}: {
  campaign: Campaign;
  dark?: boolean;
  showTagline?: boolean;
}) {
  const rotate = useBrochureRotation("cover");
  const framed =
    campaign.neptunLogoOption === "framed" && !campaign.brandAssets?.neptun;
  return (
    <div
      className={`brochure-mark ${dark ? "dark" : ""} ${framed ? "framed" : ""}`}
    >
      {framed ? (
        <div className="brochure-framed-logo">
          <img
            src={brochureAssetSource(campaign, "neptun")}
            alt="NEPTUN — Jeto më mirë, çdo ditë."
          />
        </div>
      ) : (
        <>
          <img src={brochureAssetSource(campaign, "neptun")} alt="NEPTUN" />
          {showTagline && (
            <em {...rotate("brand-tagline", t("Brand tagline"))}>
              Jeto më mirë, çdo ditë.
            </em>
          )}
        </>
      )}
    </div>
  );
}

function regionStyle(placement?: Placement): React.CSSProperties | undefined {
  if (!placement) return undefined;
  return {
    transform: `translate(${placement.x || 0}cqw, ${placement.y || 0}cqw)`,
    ...(placement.width ? { width: `${placement.width}%`, flex: "none" } : {}),
    ...(placement.height ? { minHeight: `${placement.height}cqw` } : {}),
  };
}

function savingRegionStyle(
  placement?: Placement,
): React.CSSProperties | undefined {
  if (!placement) return undefined;
  return { ...regionStyle(placement), height: "auto" };
}

function manualSaving(product: Product) {
  const placement = product.brochureContentPlacement?.saving;
  return (
    placement &&
    ["x", "y", "width", "height"].some(
      (key) => placement[key as keyof Placement] !== undefined,
    )
  );
}

interface LayoutHandlesProps {
  product: Product;
  kind: string;
  placement?: Placement;
  onChange: NonNullable<ProductEditingProps["onLayoutRegion"]>;
  baseWidth: number;
  widthScope?: "card" | "parent";
  minimumWidth?: number;
  targetSelector?: string;
  containWithinCard?: boolean;
  toolbar?: boolean;
  onRemove?: () => void;
}
interface LayoutGesture {
  type: string;
  corner?: ResizeCorner;
  element: HTMLElement;
  card: DOMRect;
  page: DOMRect;
  widthReference: number;
  originalStyle: string;
  originalManual?: string;
  originalSavingManual?: string;
  keepSize?: boolean;
  placement?: Placement;
  x: number;
  y: number;
  initial: { x: number; y: number; width: number; height: number };
  next?: { x: number; y: number; width: number; height: number };
  contained?: boolean;
}
function LayoutHandles({
  product,
  kind,
  placement,
  onChange,
  baseWidth,
  widthScope = "card",
  minimumWidth = kind === "saving" || kind === "brand" ? 2 : 20,
  targetSelector,
  containWithinCard = false,
  toolbar = false,
  onRemove,
}: LayoutHandlesProps) {
  const gesture = React.useRef<LayoutGesture | null>(null);
  const pendingMove = React.useRef<Pick<PointerEvent, "pointerId" | "clientX" | "clientY"> | null>(null);
  const directRef = React.useRef<HTMLElement | null>(null);
  const suppressClick = React.useRef(false);
  const [dimensions, setDimensions] = React.useState<string | null>(null);
  function begin(
    event: React.PointerEvent<HTMLElement> | PointerEvent,
    type: string,
    directElement?: HTMLElement,
    origin = { clientX: event.clientX, clientY: event.clientY },
  ) {
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    const element =
      directElement ||
      (targetSelector
        ? handle
            .closest(".brochure-product")
            ?.querySelector<HTMLElement>(targetSelector)
        : handle.closest(".cs-region-handles")?.parentElement);
    if (!element) return;
    const cardElement = element.closest(".brochure-product");
    const pageElement = element.closest(".brochure-page");
    if (!cardElement || !pageElement || !element.parentElement) return;
    const card = (
      targetSelector ? element.parentElement : cardElement
    ).getBoundingClientRect();
    const page = pageElement.getBoundingClientRect();
    const rect = measureWithoutRotation(element, () => element.getBoundingClientRect());
    const widthReference =
      widthScope === "parent"
        ? element.parentElement.getBoundingClientRect().width
        : card.width;
    const originalStyle = element.style.cssText;
    const originalManual = element.dataset.nameDividerManual;
    const originalSavingManual = element.dataset.savingManual;
    const keepSize = type === "move" &&
      (kind !== "saving" || !element.style.scale || Boolean(placement));
    const freePosition = hasManualBrochureOffset(element);
    const alignedPrice = kind === "price" && Boolean(element.style.translate);
    const aligned =
      (kind === "details" || kind === "specs" || kind === "saving" || alignedPrice) && !placement && !freePosition
        ? materializeProductNameAlignment(
            element,
            page.width,
            rect.width / (element.offsetWidth || rect.width),
          )
        : { x: 0, y: 0 };
    const initial = {
      x: aligned.x,
      y: aligned.y,
      width: (rect.width / widthReference) * 100 || baseWidth,
      height: (rect.height / page.width) * 100,
      ...placement,
    };
    if (kind === "saving" || kind === "specs") {
      if (kind === "saving") {
        element.dataset.savingManual = "true";
        if (!freePosition) element.style.translate = "";
        element.style.scale = "";
      }
      const style = kind === "saving" ? savingRegionStyle : regionStyle;
      updateRotatedElementStyle(element, style(keepSize ? { ...placement, x: initial.x, y: initial.y } : initial));
      const positioned = measureWithoutRotation(element, () => element.getBoundingClientRect());
      initial.x += ((rect.left - positioned.left) / page.width) * 100;
      initial.y += ((rect.top - positioned.top) / page.width) * 100;
      updateRotatedElementStyle(element, style(keepSize ? { ...placement, x: initial.x, y: initial.y } : initial));
    }
    if ((kind === "details" || alignedPrice) && !placement)
      updateRotatedElementStyle(element, regionStyle(keepSize ? aligned : initial));
    gesture.current = {
      type,
      corner: (handle.dataset.resizeCorner || "bottom-right") as ResizeCorner,
      element,
      card,
      page,
      widthReference,
      originalStyle,
      originalManual,
      originalSavingManual,
      keepSize,
      placement,
      x: origin.clientX,
      y: origin.clientY,
      initial,
      contained: containWithinCard,
    };
    element.closest(".cs-page-preview")?.classList.add("dragging-guides");
  }
  function move(event: { clientX: number; clientY: number }) {
    const action = gesture.current;
    if (!action) return;
    const dx = event.clientX - action.x;
    const dy = event.clientY - action.y;
    if (action.type === "move" && !action.next && Math.hypot(dx, dy) < 3)
      return;
    suppressClick.current = true;
    let next =
      action.type === "move"
        ? {
            ...action.initial,
            x: action.initial.x + (dx / action.page.width) * 100,
            y: action.initial.y + (dy / action.page.width) * 100,
          }
        : (() => {
            const ratio = action.page.width / action.widthReference;
            const frame = {
              x: action.initial.x * ratio,
              y: action.initial.y * ratio,
              width: action.initial.width,
              height: action.initial.height * ratio,
            };
            const value = resizeFromCorner(
              frame,
              (dx / action.widthReference) * 100,
              (dy / action.widthReference) * 100,
              action.corner,
              {
                lockAspect: kind === "saving",
                minWidth: minimumWidth,
                maxWidth:
                  action.contained && (kind === "saving" || kind === "price")
                    ? Math.min(
                        100,
                        (action.initial.width * action.card.height * 100) /
                          Math.max(
                            1,
                            action.initial.height * action.page.width,
                          ),
                      )
                    : 100,
                minHeight: 2 * ratio,
                maxHeight: action.contained
                  ? Math.min(
                      30 * ratio,
                      (action.card.height / action.widthReference) * 100,
                    )
                  : 30 * ratio,
              },
            );
            return {
              x: value.x / ratio,
              y: value.y / ratio,
              width: value.width,
              height: value.height / ratio,
            };
          })();
    updateRotatedElementStyle(action.element, regionStyle(action.keepSize
      ? { ...action.placement, x: next.x, y: next.y }
      : next));
    if (action.contained && action.type !== "move") {
      // Resizing a right/bottom-anchored region also moves its leading edge.
      // Measure the applied result so containment works for every anchor.
      const rect = action.element.getBoundingClientRect();
      const dx =
        rect.left < action.card.left
          ? action.card.left - rect.left
          : rect.right > action.card.right
            ? action.card.right - rect.right
            : 0;
      const dy =
        rect.top < action.card.top
          ? action.card.top - rect.top
          : rect.bottom > action.card.bottom
            ? action.card.bottom - rect.bottom
            : 0;
      next = {
        ...next,
        x: next.x + (dx / action.page.width) * 100,
        y: next.y + (dy / action.page.width) * 100,
      };
      updateRotatedElementStyle(action.element, regionStyle(next));
    }
    action.next = next;
    setDimensions(
      `${Math.round(next.width)}% × ${Math.round((next.height * action.page.width) / 100)} px`,
    );
  }
  function end(event: { stopPropagation: () => void }, cancelled = false) {
    const action = gesture.current;
    if (!action) return;
    event.stopPropagation();
    action.element
      .closest(".cs-page-preview")
      ?.classList.remove("dragging-guides");
    gesture.current = null;
    setDimensions(null);
    if (cancelled || !action.next) {
      action.element.style.cssText = action.originalStyle;
      if (action.originalManual === undefined)
        delete action.element.dataset.nameDividerManual;
      else action.element.dataset.nameDividerManual = action.originalManual;
      if (action.originalSavingManual === undefined)
        delete action.element.dataset.savingManual;
      else action.element.dataset.savingManual = action.originalSavingManual;
    } else if (action.keepSize) {
      const { x, y } = action.next;
      onChange(product, kind, { ...placement, x, y });
    } else onChange(product, kind, action.next);
  }
  React.useEffect(() => {
    const anchor = directRef.current;
    const element = targetSelector
      ? anchor
          ?.closest(".brochure-product")
          ?.querySelector<HTMLElement>(targetSelector)
      : anchor?.closest(".cs-region-handles")?.parentElement;
    if (!element || !onChange) return;
    const down = (event: PointerEvent) => {
      const blocked = (event.target as Element).closest(
        "button,input,textarea,select,.product-detail-block,.cs-region-handles",
      );
      if (event.button !== 0 || (blocked && blocked !== element)) return;
      suppressClick.current = false;
      // A tap must not materialize automatic badge placement between clicks.
      if (kind === "saving") {
        event.preventDefault();
        event.stopPropagation();
        element.setPointerCapture(event.pointerId);
        pendingMove.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY };
        return;
      }
      begin(event, "move", element);
    };
    const directMove = (event: PointerEvent) => {
      const start = pendingMove.current;
      if (start) {
        if (start.pointerId !== event.pointerId || Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < 3) return;
        pendingMove.current = null;
        begin(event, "move", element, start);
      }
      move(event);
    };
    const up = (event: PointerEvent) => { pendingMove.current = null; end(event); };
    const cancel = (event: PointerEvent) => { pendingMove.current = null; end(event, true); };
    const click = (event: PointerEvent) => {
      if (suppressClick.current) {
        if ((event.target as Element).closest("button,.cs-region-handles")) {
          suppressClick.current = false;
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }
    };
    const keydown = (event: KeyboardEvent) => {
      if (
        event.target !== element ||
        !onRemove ||
        !["Delete", "Backspace"].includes(event.key)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      onRemove();
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", directMove);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", cancel);
    element.addEventListener("lostpointercapture", cancel);
    element.addEventListener("click", click, true);
    element.addEventListener("keydown", keydown);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", directMove);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", cancel);
      element.removeEventListener("lostpointercapture", cancel);
      element.removeEventListener("click", click, true);
      element.removeEventListener("keydown", keydown);
    };
  });
  if (toolbar)
    return (
      <button
        ref={directRef as React.Ref<HTMLButtonElement>}
        type="button"
        title={t("Move savings badge")}
        aria-label={`${t("Move savings badge")}: ${product.name}`}
        onPointerDown={(event) => begin(event, "move")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={(event) => end(event, true)}
        onLostPointerCapture={(event) => end(event, true)}
        onClick={(event) => event.stopPropagation()}
      >
        ◉
      </button>
    );
  return (
    <span
      className="cs-region-handles"
      data-export-hide="true"
      ref={directRef as React.Ref<HTMLSpanElement>}
    >
      {dimensions && <span className="cs-region-dimensions">{dimensions}</span>}
      <button
        type="button"
        className="cs-region-handle move"
        title={t("Move within product block")}
        aria-label={
          kind === "saving"
            ? `${t("Move savings badge")}: ${product.name}`
            : `${t("Move")} ${kind}: ${product.name}`
        }
        onPointerDown={(event) => begin(event, "move")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={(event) => end(event, true)}
        onLostPointerCapture={(event) => end(event, true)}
        onClick={(event) => event.stopPropagation()}
      >
        <EditorIcon name="move" />
      </button>
      <CornerHandles
        label={`${kind === "saving" ? t("Savings badge") : kind}: ${product.name}`}
        className="cs-region-handle resize"
        onStart={(event) => begin(event, "resize")}
      />
      {onRemove && (
        <button
          type="button"
          className="cs-region-handle remove"
          title={t("Remove savings badge")}
          aria-label={`${t("Remove savings badge")}: ${product.name}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRemove();
          }}
        >
          <EditorIcon name="trash" />
        </button>
      )}
    </span>
  );
}

function SavingsHandles({
  product,
  onChange,
  widthScope = "parent",
}: {
  product: Product;
  onChange: ProductEditingProps["onLayoutRegion"];
  widthScope?: "card" | "parent";
}) {
  if (!onChange) return null;
  const placement = product.brochureContentPlacement?.saving;
  return (
    <LayoutHandles
      product={product}
      kind="saving"
      placement={placement}
      onChange={onChange}
      baseWidth={13}
      widthScope={widthScope}
      onRemove={() =>
        onChange(product, "saving", { ...placement, hidden: true })
      }
    />
  );
}

interface PriceProps {
  campaign: Campaign;
  product: Product;
  light?: boolean;
  priceLogo: string;
  installments: number;
  style?: string;
  savingMode: string;
  placement?: Placement;
  onLayoutRegion?: (
    product: Product,
    kind: string,
    placement: Placement,
  ) => void;
  onEditPrice?: (product: Product) => void;
  onEditSavings?: (product: Product) => void;
  layoutBaseWidth?: number;
  containLayout?: boolean;
  interior?: boolean;
}

function Price({
  campaign,
  product,
  light,
  priceLogo,
  installments: campaignInstallments,
  style,
  savingMode,
  placement,
  onLayoutRegion,
  onEditPrice,
  onEditSavings,
  layoutBaseWidth,
  containLayout = false,
  interior,
}: PriceProps) {
  const rotate = useBrochureRotation("product", product.code);
  const explicitEditing = campaign.brochureWorkflowVersion === 1;
  const installments = explicitEditing
    ? productInstallmentCount(product, campaign)
    : campaignInstallments;
  const editPriceFromArtwork = explicitEditing ? undefined : onEditPrice;
  if (!validOffer(product))
    return (
      <div
        className="brochure-price missing"
        role={editPriceFromArtwork ? "button" : undefined}
        tabIndex={editPriceFromArtwork ? 0 : undefined}
        onClick={editPriceFromArtwork ? () => editPriceFromArtwork(product) : undefined}
        onKeyDown={
          editPriceFromArtwork
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  editPriceFromArtwork(product);
                }
              }
            : undefined
        }
      >
        {explicitEditing && onEditPrice ? (
          <button
            type="button"
            className="cs-price-missing-edit"
            data-export-hide="true"
            onClick={() => onEditPrice(product)}
          >
            Vendos çmimin e ofertës
          </button>
        ) : "Vendos çmimin e ofertës"}
      </div>
    );
  const saleText = money(product.sale);
  const redCard = usesRedReferencePrice(product, campaign);
  const blueCard =
    usesBlueReferencePrice(product, campaign) ||
    (!redCard && (style === "card" || style === "compact"));
  const priceSize =
    saleText.length > 5
      ? "extra-compact"
      : saleText.length > 3
        ? "compact"
        : "";
  const priceScale = defaultRegionScale(campaign, "price", placement);
  return (
    <div
      className={`brochure-price ${light ? "light" : ""} ${confirmedHigherPrice(product) ? "higher" : ""} ${priceSize} style-${style} ${redCard ? "red-reference-price" : blueCard ? "reference-price-card" : ""}`}
      data-price-size-default={
        !placement?.width && !placement?.height && priceScale.scale === undefined
          ? "true"
          : undefined
      }
      data-price-position-default={
        !placement && priceScale.scale === undefined ? "true" : undefined
      }
      {...rotate("price", `${t("Price")} · ${product.name}`, {
        ...regionStyle(placement),
        ...priceScale,
      })}
      role={editPriceFromArtwork ? "button" : undefined}
      tabIndex={editPriceFromArtwork ? 0 : undefined}
      onClick={editPriceFromArtwork ? () => editPriceFromArtwork(product) : undefined}
      onKeyDown={
        editPriceFromArtwork
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                editPriceFromArtwork(product);
              }
            }
          : undefined
      }
    >
      {redCard ? (
        <RedReferencePrice
          variant={isBlackFridayBrochure(campaign) ? "black-friday" : "default"}
          product={product}
          installments={installments}
          showRegular={hasRegularPrice(product)}
          logo={
            campaign.priceLogo && campaign.priceLogo !== "symbol"
              ? priceLogo
              : ""
          }
        />
      ) : blueCard ? (
        <>
          <ReferencePriceCard
            standardFrame={interior}
            logo={
              campaign.priceLogo && campaign.priceLogo !== "symbol"
                ? priceLogo
                : ""
            }
            product={product}
            installments={installments}
            showRegular={hasRegularPrice(product)}
            savingMode={savingMode}
            showSaving={!usesOnlineSavingsCircle(campaign)}
            onEditSavings={explicitEditing ? undefined : onEditSavings}
            savingStyle={{
              ...savingRegionStyle(product.brochureContentPlacement?.saving),
              ...defaultRegionScale(
                campaign,
                "saving",
                product.brochureContentPlacement?.saving,
              ),
            }}
            savingControls={
              <SavingsHandles
                product={product}
                onChange={onLayoutRegion}
                widthScope="parent"
              />
            }
          />
          {confirmedHigherPrice(product) && (
            <span className="brochure-price-warning reference-price-increase">
              −
              {Math.round(
                (Number(product.sale) / Number(product.regular) - 1) * 100,
              )}
              %
            </span>
          )}
        </>
      ) : (
        <>
          <div className="brochure-price-top">
            {hasRegularPrice(product) && <del>{money(product.regular)} <span className="brochure-euro">€</span></del>}
            {confirmedHigherPrice(product) && (
              <span className="brochure-price-warning">
                −
                {Math.round(
                  (Number(product.sale) / Number(product.regular) - 1) * 100,
                )}
                %
              </span>
            )}
          </div>
          <div className="brochure-price-sale">
            {style !== "minimal" && (
              <span className="brochure-happy-mark">
                <img src={priceLogo} alt="Çmimi haPPy" />
              </span>
            )}
            <strong>
              <span>{saleText}</span>
              <small className="brochure-euro">€</small>
            </strong>
          </div>
          {style !== "minimal" && (
            <div className="brochure-price-month">
              <span className="brochure-installment-prefix">
                <small>KËSTI</small>
                <b>{installments}x</b>
              </span>
              <span className="brochure-installment-amount">
                {money(productInstallmentAmount(product, installments))} <span className="brochure-euro">€</span>
              </span>
            </div>
          )}
        </>
      )}
      {onLayoutRegion && (
        <LayoutHandles
          product={product}
          kind="price"
          placement={placement}
          onChange={onLayoutRegion}
          baseWidth={layoutBaseWidth ?? (redCard ? 50 : blueCard ? 56 : 44)}
          containWithinCard={containLayout}
        />
      )}
      {explicitEditing && (onEditPrice || onEditSavings) && (
        <div className="cs-price-edit-actions" data-export-hide="true">
          {onEditPrice && (
            <button
              type="button"
              aria-label={`${t("Edit price here")}: ${product.name}`}
              onClick={() => onEditPrice(product)}
            >
              <EditorIcon name="edit" /> {t("Edit price here")}
            </button>
          )}
          {onEditSavings && (
            <button
              type="button"
              aria-label={`${t("Edit savings badge")}: ${product.name}`}
              onClick={() => onEditSavings(product)}
            >
              <EditorIcon name="edit" /> {t("Savings badge")}
            </button>
          )}
        </div>
      )}
      {!explicitEditing && onEditSavings && (
        <button
          type="button"
          className="cs-price-savings-settings"
          data-export-hide="true"
          aria-label={`${t("Edit savings badge")}: ${product.name}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onEditSavings(product);
          }}
        >
          <EditorIcon name="edit" /> {t("Savings badge")}
        </button>
      )}
    </div>
  );
}

export function ProductBannerArtwork({
  artwork,
  campaign,
  onChange,
}: {
  artwork: Artwork;
  campaign: Campaign;
  onChange?: (changes: Partial<Artwork>) => void;
}) {
  const entries = campaign.brochureWorkflowVersion === 1 ? bannerOffers(artwork) : [];
  const banner = artwork.productBanner;
  if (entries.length < 2 || !banner || banner.layout === "image-only") {
    return <ProductBannerOfferArtwork artwork={artwork} campaign={campaign} onChange={onChange} />;
  }
  return (
    <div className="brochure-banner-multiple" data-banner-background={artwork.image ? banner.layout : undefined}>
      {artwork.image && (
        <div className="brochure-banner-multiple-background">
          <ProductBannerOfferArtwork artwork={{ ...artwork, productBanner: { layout: "image-only" } }} campaign={campaign} onChange={onChange} />
        </div>
      )}
      <div className="brochure-banner-offer-slots" style={{ gridTemplateColumns: `repeat(${entries.length}, minmax(0, 1fr))` }}>
        {entries.map(({ offer, placement }, index) => (
          <div className="brochure-banner-offer-slot" key={offer.code}>
            <ProductBannerOfferArtwork
              artwork={{
                ...artwork,
                ...bannerOfferPlacement({}),
                ...placement,
                bannerSavingsOffset: index === 0 ? artwork.bannerSavingsOffset : undefined,
                image: undefined,
                productBanner: { ...banner, offer, additionalOffers: undefined },
              }}
              campaign={campaign}
              onChange={onChange ? (changes) => {
                if (index === 0) onChange({ ...changes, ...(changes.productBanner && {
                  productBanner: { ...banner, manualOffer: changes.productBanner.manualOffer, offer: changes.productBanner.offer },
                }) });
                else onChange({ productBanner: { ...banner, manualOffer: true, additionalOffers: banner.additionalOffers?.map((item) =>
                  item.offer.code === offer.code ? {
                    ...item,
                    placement: bannerOfferPlacement({ ...item.placement, ...changes }),
                    offer: changes.productBanner?.offer ?? item.offer,
                  } : item,
                ) } });
              } : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function ProductBannerOfferArtwork({ artwork, campaign, onChange }: {
  artwork: Artwork;
  campaign: Campaign;
  onChange?: (changes: Partial<Artwork>) => void;
}) {
  const offerRef = React.useRef<HTMLDivElement>(null);
  const photoRef = React.useRef<HTMLDivElement>(null);
  const placement = useBannerPlacement(artwork, onChange);
  const banner = artwork.productBanner;
  const offer = banner?.offer && !(Number(banner.offer.sale) > 0)
    ? withBannerPrice(banner.offer, bannerPriceSources(campaign))
    : banner?.offer;
  const savingsEvents = useSavingsToggle(onChange && banner && offer ? () => {
    onChange({ productBanner: {
      ...banner,
      manualOffer: true,
      offer: { ...offer, savingMode: nextSavingMode(savingModeFor(campaign, offer)) },
    } });
  } : undefined);
  const layerEditing = campaign.brochureWorkflowVersion === 1;
  const region = (field: Parameters<typeof placement.current>[0], label: string) => ({
    style: { transform: bannerPlacementTransform(placement.current(field)) },
    title: onChange ? label : undefined,
    onPointerDown: onChange ? (event: React.PointerEvent<HTMLElement>) => placement.start(event, field, event.currentTarget) : undefined,
  });
  const resizeRegion = (field: Parameters<typeof placement.current>[0], label: string) =>
    layerEditing && onChange && (
      <CornerHandles label={label} className="banner-part-resize" onStart={(event, corner) => placement.start(event, field, event.currentTarget.parentElement, corner)} />
    );
  const interactions = onChange ? {
    onPointerMove: placement.move,
    onPointerUp: (event: React.PointerEvent) => placement.finish(event, true),
    onPointerCancel: (event: React.PointerEvent) => placement.finish(event, false),
    onLostPointerCapture: (event: React.PointerEvent) => placement.finish(event, false),
  } : {};
  const backgroundTarget = React.useContext(BannerBackgroundTarget);
  const background = artwork.image && (
    <BannerImage artwork={artwork} enableProductLink={!onChange} {...(layerEditing ? region("bannerBackgroundPlacement", t("Move banner background image")) : {})}>
      {resizeRegion("bannerBackgroundPlacement", t("Banner background"))}
    </BannerImage>
  );
  const image = background && backgroundTarget ? createPortal(background, backgroundTarget) : background;
  if (!banner || !offer || banner.layout === "image-only")
    return layerEditing && image ? <div className="brochure-banner-background-only" {...interactions}>{image}</div> : image || null;
  const product: Product = { ...offer, source: "import" };
  const style = offerStyleFor(campaign, product);
  const savingMode = savingModeFor(campaign, product);
  const colors = productColors(product);
  const manualName = offer.bannerDisplayName?.trim();
  const name = manualName || brochureProductName(product, undefined, campaign);
  const tefal = /^TEFAL$/i.test(product.brand?.trim() || "");
  const model = tefal && !manualName && !product.excelSource?.preserveWorksheet
    ? name.match(/\s+((?:DUETTO\+\s+)?(?=[A-Z0-9-]{5,}$)(?=[A-Z0-9-]*\d)[A-Z0-9-]+)$/i)
    : null;
  const details = layerEditing
    ? (savedDetailEntries(product) ?? Object.entries(product.specs || {}))
      .filter(([label, value]) => value && !isWarrantyDetail(label, value)).slice(0, 4)
    : [];
  const warranty = layerEditing ? productWarranty(product) : null;
  const hasDetails = !offer.hideBannerDetails && (details.length > 0 || Boolean(warranty));
  const removePart = (field: "hideBannerDetails" | "hideBannerCopy") => {
    if (!layerEditing || !onChange) return null;
    const label = t(field === "hideBannerDetails" ? "Remove banner details" : "Remove banner name and logo");
    return (
      <button type="button" className="banner-part-remove" data-export-hide="true"
        title={label} aria-label={label}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onChange({ productBanner: { ...banner, manualOffer: true, offer: { ...offer, [field]: true } } });
        }}>
        <EditorIcon name="trash" />
      </button>
    );
  };
  const singleLink = layerEditing && !onChange && !offer.bundlePhotos ? neptunProductUrl(product.url) : null;
  const price = <Price
    campaign={campaign}
    product={product}
    priceLogo={priceLogoSource(campaign)}
    installments={offer.brochureInstallmentCount ?? installmentCount(campaign)}
    style={style}
    savingMode={savingMode}
  />;
  return (
    <div
      className="brochure-product-banner"
      data-layout={banner.layout}
      data-has-image={Boolean(image)}
      data-banner-layers={layerEditing || undefined}
      data-banner-editable={onChange ? "true" : undefined}
      {...savingsEvents}
      data-banner-overflow={Boolean(layerEditing || placement.offer || placement.photo || placement.savings) || undefined}
      style={{ color: artwork.color }}
      {...interactions}
    >
      {image}
      <div
        className="brochure-banner-offer"
        data-banner-offer-code={layerEditing ? product.code : undefined}
        data-tefal-price-rule={tefal || undefined}
        data-banner-details={hasDetails || undefined}
        ref={offerRef}
        style={{ transform: bannerPlacementTransform(placement.offer) }}
      >
        {(offer.bundlePhotos ? offer.bundlePhotos.some(({ image }) => image) : offer.image) && (
          <div className="brochure-banner-photo-frame">
            <div className="brochure-banner-photo-positioned" data-bundle-photos={offer.bundlePhotos ? true : undefined} ref={photoRef} style={{ transform: bannerPlacementTransform(placement.photo) }}>
              {offer.bundlePhotos ? offer.bundlePhotos.map((photo) => photo.image && (
                <BannerBundlePhoto
                  key={photo.code}
                  refine={product.excelSource?.refineCutout}
                  name={photo.name}
                  source={photo.image}
                  url={photo.url}
                  artwork={{
                    ...artwork,
                    bannerPhotoPlacement: photo.placement,
                    bannerOfferPlacement: { x: 0, y: 0, scale: (placement.offer?.scale ?? 1) * (placement.photo?.scale ?? 1) },
                  }}
                  onChange={onChange ? (changes) => onChange({ productBanner: { ...banner, offer: { ...offer,
                    bundlePhotos: offer.bundlePhotos?.map((item) => item.code === photo.code ? { ...item, placement: changes.bannerPhotoPlacement } : item),
                  } } }) : undefined}
                />
              )) : offer.image && (
                <BannerOfferPhoto source={offer.image} name={offer.name} cutout={layerEditing} refine={product.excelSource?.refineCutout}
                  onPointerDown={onChange ? (event) => placement.start(event, "bannerPhotoPlacement", photoRef.current) : undefined}
                />
              )}
              {onChange && (
                <CornerHandles label={t("Banner product photo")} className="banner-photo-resize" onStart={(event, corner) => placement.start(event, "bannerPhotoPlacement", photoRef.current, corner)} />
              )}
            </div>
          </div>
        )}
        {!offer.hideBannerCopy && <div className="brochure-banner-product-copy" {...(layerEditing ? region("bannerCopyPlacement", t("Move banner product name")) : {})}>
          {showProductColors(product, colors.length) && (
            <span
              className="brochure-banner-colors"
              aria-label={colors.map(({ name }) => name).join(", ")}
            >
              {colors.map(({ id, name, hex }) => (
                <i
                  key={id || name}
                  className="brochure-color-dot"
                  title={name}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </span>
          )}
          {isAppleProduct(product) ? (
            <AppleOfferBranding campaign={campaign} product={product} inCopy />
          ) : (
            <ProductBrandArtwork campaign={campaign} product={product} />
          )}
          <span data-product-name style={manualName ? { whiteSpace: "pre-line", textTransform: "none" } : undefined}>
            {model ? name.slice(0, model.index) : name}
          </span>
          {model && <span className="brochure-banner-model brochure-product-code">{model[1]}</span>}
          {resizeRegion("bannerCopyPlacement", t("Product name"))}
          {removePart("hideBannerCopy")}
        </div>}
        <div className="brochure-banner-prices">
          {validSale(product) &&
            (!usesBlueReferencePrice(product, campaign) ||
              usesOnlineSavingsCircle(campaign)) && (
              <span
                className="brochure-banner-saving"
                data-editable={onChange ? "true" : undefined}
                {...(layerEditing ? region("bannerSavingsPlacement", t("Move savings badge")) : {
                  style: { transform: placement.savings ? `translate(${placement.savings.x}cqw, ${placement.savings.y}cqw)` : undefined },
                  title: onChange ? t("Move savings badge") : undefined,
                  onPointerDown: onChange ? (event: React.PointerEvent<HTMLElement>) => placement.start(event, "bannerSavingsOffset", event.currentTarget) : undefined,
                })}
              >
                <SavingsCircleArtwork
                  product={product}
                  savingMode={savingMode}
                  width={brochureSavingsFrameWidth(product)}
                  defaultTextColor={usesOnlineSavingsCircle(campaign) ? ONLINE_SAVINGS_TEXT : undefined}
                />
                {resizeRegion("bannerSavingsPlacement", t("Savings badge"))}
              </span>
            )}
          {layerEditing ? <div className="brochure-banner-price-group" {...region("bannerPricePlacement", t("Move banner prices"))}>{price}{resizeRegion("bannerPricePlacement", t("Price"))}</div> : price}
        </div>
        {hasDetails && (
          <div className="brochure-banner-details" {...region("bannerDetailsPlacement", t("Move banner product details"))}>
            {details.map(([label, value]) => (
              <span className="brochure-banner-detail" key={label}>
                <FittedDetailValue text={<>{value}</>} />
              </span>
            ))}
            {warranty && (
              <span className="brochure-banner-detail">
                <FittedDetailValue text={`${warranty.count} ${warranty.unit} ${t("Warranty")}`} />
              </span>
            )}
            {resizeRegion("bannerDetailsPlacement", t("Product details"))}
            {removePart("hideBannerDetails")}
          </div>
        )}
        {tefal && !offer.hideBannerCopy && (
          <ProductNameDivider rowRef={offerRef} copySelector=".brochure-banner-product-copy" firstLine keepCopyInFrame />
        )}
        {singleLink && <a className="brochure-banner-offer-link" href={singleLink} data-banner-product-link="product" aria-label={product.name} target="_blank" rel="noreferrer" />}
        {onChange && (
          <>
            <button
              type="button"
              data-export-hide="true"
              className="banner-offer-move"
              onPointerDown={(event) => placement.start(event, "bannerOfferPlacement", offerRef.current)}
              onClick={(event) => event.stopPropagation()}
            >
              <EditorIcon name="move" /> {t("Move product group")}
            </button>
            <CornerHandles label={t("Banner product group")} className="banner-offer-resize" onStart={(event, corner) => placement.start(event, "bannerOfferPlacement", offerRef.current, corner)} />
          </>
        )}
      </div>
    </div>
  );
}

function BannerBundlePhoto({ source, name, url, artwork, onChange, refine }: {
  refine?: boolean;
  source: string;
  name: string;
  url?: string;
  artwork: Artwork;
  onChange?: (changes: Partial<Artwork>) => void;
}) {
  const placement = useBannerPlacement(artwork, onChange);
  const frame = React.useRef<HTMLDivElement>(null);
  const link = !onChange && neptunProductUrl(url);
  const image = <BannerOfferPhoto source={source} name={name} refine={refine} cutout
    onPointerDown={onChange ? (event) => placement.start(event, "bannerPhotoPlacement", frame.current) : undefined} />;
  return <div className="brochure-banner-bundle-member" ref={frame}
    style={{ transform: bannerPlacementTransform(placement.photo) }}
    onPointerMove={placement.move}
    onPointerUp={(event) => placement.finish(event, true)}
    onPointerCancel={(event) => placement.finish(event, false)}
    onLostPointerCapture={(event) => placement.finish(event, false)}>
    {link ? <a href={link} data-banner-product-link="product" aria-label={name} target="_blank" rel="noreferrer">{image}</a> : image}
    {onChange && <CornerHandles label={name} className="banner-part-resize" onStart={(event, corner) => placement.start(event, "bannerPhotoPlacement", frame.current, corner)} />}
  </div>;
}

function BannerOfferPhoto({ source, name, cutout, onPointerDown, refine }: {
  refine?: boolean;
  source: string;
  name: string;
  cutout: boolean;
  onPointerDown?: React.PointerEventHandler<HTMLImageElement>;
}) {
  const [prepared, setPrepared] = React.useState<{ source: string; image: string }>();
  const src = cutout && prepared?.source === source ? prepared.image : source;
  const imageRef = React.useRef<HTMLImageElement>(null);
  React.useLayoutEffect(() => {
    const image = imageRef.current;
    const frame = image?.closest<HTMLElement>(".brochure-banner-photo-positioned, .brochure-banner-bundle-member");
    const slot = frame?.parentElement;
    if (!cutout || !image || !frame || !slot) return;
    // Keep the same centre and contain fit, but put handles on the photo
    // instead of the empty space on either side of its grid cell.
    const fit = () => {
      const columns = frame.classList.contains("brochure-banner-bundle-member")
        ? slot.querySelectorAll(":scope > .brochure-banner-bundle-member").length
        : 1;
      const width = slot.clientWidth / Math.max(1, columns);
      const height = slot.clientHeight;
      if (!width || !height || !image.naturalWidth || !image.naturalHeight) return;
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      frame.style.width = image.naturalWidth * scale + "px";
      frame.style.height = image.naturalHeight * scale + "px";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(slot);
    image.addEventListener("load", fit);
    return () => {
      observer.disconnect();
      image.removeEventListener("load", fit);
      frame.style.width = frame.style.height = "";
    };
  }, [cutout, src]);
  return <img ref={imageRef} className="brochure-banner-product-photo" src={src} alt={name} draggable={false}
    data-brochure-photo-source={src !== source ? source : undefined}
    title={onPointerDown ? t("Drag banner product photo") : undefined} onPointerDown={onPointerDown}
    onLoad={cutout && src === source ? (event) => {
      const image = productPhotoWithoutPlainBackdrop(event.currentTarget, false, refine || isGroomingPhoto(name));
      if (image && image !== source) setPrepared({ source, image });
    } : undefined}
  />;
}

export interface ProductEditingProps {
  onEditImage?: (product: Product, artworkId?: string) => void;
  onEditDetails?: (product: Product, detailKey?: string) => void;
  onEditPrice?: (product: Product) => void;
  onEditSavings?: (product: Product) => void;
  onEditScreen?: (product: Product) => void;
  onDropImage?: (product: Product, file: File) => void;
  onMove?: (product: Product) => void;
  onRemoveProduct?: (product: Product) => void;
  onPlaceImage?: (product: Product, placement: NonNullable<Product["brochureImagePlacement"]>) => void;
  onResizeCard?: (
    product: Product,
    size: { width: number; height: number },
  ) => void;
  onLayoutRegion?: (
    product: Product,
    kind: string,
    placement: Placement,
  ) => void;
  onReorderDetails?: (
    product: Product,
    from: number,
    to: number,
    entries: Array<[string, string]>,
  ) => void;
  onProductChange?: (
    product: Product,
    field: keyof Product | Partial<Product>,
    value?: Product[keyof Product],
  ) => void;
  onProductDragStart?: (
    product: Product,
    event: React.DragEvent<HTMLElement>,
  ) => void;
  onProductDragEnd?: React.DragEventHandler<HTMLElement>;
  onProductDragOver?: (
    product: Product,
    event: React.DragEvent<HTMLElement>,
  ) => void;
  onProductDrop?: (
    product: Product,
    event: React.DragEvent<HTMLElement>,
  ) => void;
  draggingCode?: string | null;
  dropCode?: string | null;
}
interface ProductCardProps extends ProductEditingProps {
  photoReplaced?: boolean;
  sourceFrame?: BlackFridayFrame;
  quickEdit?: ReturnType<typeof useProductQuickEdit>;
  extraImage?: ReturnType<typeof useExtraProductImage>;
  onEditColors?: () => void;
  campaign: Campaign;
  product: Product;
  light?: boolean;
  hero?: boolean;
  interior?: boolean;
  brandHeaderAtTop?: boolean;
  appleBranding?: "page" | "offer";
  appleResellerWithCopy?: boolean;
  onCampaignAssetChange?: CampaignAssetChange;
  priceLogo: string;
  installments: number;
  layout?: string;
  gridIndex?: number;
  gridPlacement?: React.CSSProperties;
  pageColor?: string;
  appearanceTextColor?: string;
}
export interface BrochurePageProps extends ProductEditingProps {
  onCampaignAssetChange?: CampaignAssetChange;
  campaign: Campaign;
  settings?: Settings;
  onArtworkChange?: PageArtworkProps["onChange"];
  onArtworkRemove?: PageArtworkProps["onRemove"];
  onReplaceCoverLogo?: (file: File) => void;
  onChooseCoverLogo?: () => void;
  onReplaceCoverPhoto?: (file: File) => void;
  onCoverImageChange?: (source: string) => void;
  onReplaceCoverArtwork?: (key: string, file: File) => void;
  onPageDecorationChange?: PageDecorationChange;
  onCoverTextChange?: (
    field: "coverHeadline" | "type" | "tagline" | "coverBrandTagline",
    value: string,
  ) => void;
  onFooterTextChange?: (
    field: "dateText" | "paymentText",
    value: string,
  ) => void;
  onCoverElementChange?: CoverElementProps["onChange"];
  onCoverElementHide?: CoverElementProps["onHide"];
  onStoresFooterChange?: CompactStoresFooterProps["onChange"];
  onStoresFooterHide?: CompactStoresFooterProps["onHide"];
  onHideStore?: CompactStoresFooterProps["onHideStore"];
  onStoreChange?: CompactStoresFooterProps["onStoreChange"];
  onContactChange?: CompactStoresFooterProps["onContactChange"];
}
export interface ProductPageProps extends BrochurePageProps {
  page: BrochurePage;
}
interface ImageGesture {
  corner?: ResizeCorner;
  imageRect?: DOMRect;
  visibleRect?: ReturnType<typeof containedPhotoBox>;
  type: "move" | "scale";
  x: number;
  y: number;
  rect: DOMRect;
  rotation: number;
  initial: { x: number; y: number; scale: number };
  next?: Placement;
  moved?: boolean;
}
interface CardGesture {
  type: "card";
  x: number;
  y: number;
  width: number;
  height: number;
  initial: { width: number; height: number };
  config: ReturnType<typeof layoutGrid>;
  next?: { width: number; height: number };
}
export function ProductCard(props: ProductCardProps) {
  const [editingColors, setEditingColors] = React.useState(false);
  if (props.photoReplaced)
    props = {
      ...props,
      onEditImage: undefined,
      onEditScreen: undefined,
      onDropImage: undefined,
      onPlaceImage: undefined,
    };
  const quickEdit = useProductQuickEdit({
    campaign: props.campaign,
    product: props.product,
    onChange: props.onProductChange
      ? (changes) => props.onProductChange?.(props.product, changes)
      : undefined,
    onEditImage: props.onEditImage,
  });
  // The chooser finishes after the pen menu closes. Keep its input mounted on the card.
  const extraImage = useExtraProductImage({
    product: props.product,
    campaign: props.campaign,
    save: items => props.onProductChange?.(props.product, "productArtworks", items),
  });
  const editable = props.onProductChange;
  const Card = isLargeBundleOffer(props.product) && !props.product.brochureSharedBundleDetails
    ? LargeBundleProductCard : StandardProductCard;
  return <>
    <Card {...props} quickEdit={quickEdit}
      extraImage={editable && !props.photoReplaced ? extraImage : undefined}
      onEditColors={editable ? () => setEditingColors(true) : undefined} />
    {editable && editingColors && (
      <ProductColorEditor product={props.product}
        onChange={(changes) => editable(props.product, changes)}
        onClose={() => setEditingColors(false)} />
    )}
  </>;
}
function LargeBundleProductCard(props: ProductCardProps) {
  const {
    campaign,
    product,
    photoReplaced,
    extraImage,
    quickEdit,
    light,
    priceLogo,
    installments,
    onEditImage,
    onEditDetails,
    onEditPrice,
    onEditSavings,
    onMove,
    onRemoveProduct,
    onLayoutRegion,
    onProductChange,
    layout,
    onProductDragStart,
    onProductDragEnd,
    onProductDragOver,
    onProductDrop,
    draggingCode,
    dropCode,
    pageColor,
    appleBranding,
    onCampaignAssetChange,
  } = props;
  const rotate = useBrochureRotation("product", product.code);
  const photoAreaRef = React.useRef<HTMLDivElement>(null);
  const { card: cardPlacement, ...regions } = product.brochureContentPlacement || {};
  const contentPlacement = isBlackFridayBrochure(campaign)
    ? Object.fromEntries(
        Object.entries(regions).filter(
          ([key]) => key !== "frame",
        ),
      )
    : regions;
  const size = cardSize(product, layout || "classic8", props.gridIndex);
  const style = offerStyleFor(campaign, product);
  const savingMode = savingModeFor(campaign, product);
  const changeProduct = onProductChange
    ? (
        field: keyof Product | Partial<Product>,
        value?: Product[keyof Product],
      ) => onProductChange(product, field, value)
    : undefined;
  const savings =
    validSale(product) && (!usesBlueReferencePrice(product, campaign) || usesOnlineSavingsCircle(campaign)) ? (
      <RedReferenceSavings
        brochure
        product={product}
        savingMode={savingMode}
        defaultTextColor={usesOnlineSavingsCircle(campaign) ? ONLINE_SAVINGS_TEXT : undefined}
        className="brochure-red-reference-saving"
        onEditSavings={campaign.brochureWorkflowVersion === 1 ? undefined : onEditSavings}
        style={{
          ...savingRegionStyle(contentPlacement.saving),
          ...defaultRegionScale(campaign, "saving", contentPlacement.saving),
        }}
      >
        <SavingsHandles product={product} onChange={onLayoutRegion} />
      </RedReferenceSavings>
    ) : null;
  return (
    <article
      {...quickEdit?.events}
      data-product-code={String(product.code)}
      data-cover-card-default={
        !Object.values(contentPlacement).some(Boolean) ? "true" : undefined
      }
      data-custom-product-font={
        productDesignFor(campaign).typography.font !== "automatic"
          ? "true"
          : undefined
      }
      className={`brochure-product large-bundle-product style-${style} ${draggingCode === String(product.code) ? "cs-product-dragging" : ""} ${dropCode === String(product.code) ? "cs-product-drop-target" : ""}`}
      style={{
        ...productTypographyStyle(campaign),
        gridColumn: `span ${size.width}`,
        gridRow: `span ${size.height}`,
        ...props.gridPlacement,
        ...productCardLayoutStyle(cardPlacement),
      }}
      onDragOver={(event) => onProductDragOver?.(product, event)}
      onDrop={(event) => onProductDrop?.(product, event)}
      onDragEnd={onProductDragEnd}
    >
      {extraImage?.fileInput}
      {quickEdit?.editor}
      {appleBranding === "offer" && (
        <AppleOfferBranding campaign={campaign} product={product} onChange={onCampaignAssetChange} />
      )}
      <LargeBundleOffer
        product={product}
        editable={Boolean(onEditImage || onProductChange)}
        hidePhotos={photoReplaced}
        onEditMemberImage={
          onEditImage
            ? () => (onEditDetails || onEditImage)(product)
            : undefined
        }
        pageColor={
          pageColor ||
          campaign.productBackgroundColor ||
          (light ? "#f1f2f4" : undefined)
        }
        photoAreaRef={photoAreaRef}
        artwork={photoReplaced ? null : (
          <ProductArtworkLayer
            campaign={campaign}
            product={product}
            allowPhotoOverflow
            onEditPhoto={onEditImage ? artwork => onEditImage(product, artwork.id) : undefined}
            photoAreaRef={photoAreaRef}
            onChange={changeProduct}
            editable={Boolean(changeProduct)}
          />
        )}
        brand={
          product.hideBrandLogo || appleBranding || (!photoReplaced && placedBrandLogo(product)) ? null : (
            <div
              className="large-bundle-brand-artwork brochure-brand-mark"
              {...rotate("brand", `${t("Brand logo")} · ${product.name}`, regionStyle(contentPlacement.brand))}
            >
              <BundleBrandArtwork campaign={campaign} product={product} />
              {onLayoutRegion && (
                <LayoutHandles
                  product={product}
                  kind="brand"
                  placement={contentPlacement.brand}
                  onChange={onLayoutRegion}
                  baseWidth={16.8}
                  minimumWidth={2}
                  containWithinCard
                />
              )}
            </div>
          )
        }
        savings={savings}
        price={
          <Price
            campaign={campaign}
            product={product}
            light={light}
            priceLogo={priceLogo}
            installments={installments}
            style={style}
            savingMode={savingMode}
            placement={contentPlacement.price}
            onLayoutRegion={onLayoutRegion}
            onEditPrice={onEditPrice}
            onEditSavings={onEditSavings}
            layoutBaseWidth={20.5}
            containLayout
            interior={props.interior}
          />
        }
        renderMember={(member) => {
          const key = `bundle-detail-${member.code}`;
          const lines = bundleMemberText(product, member, campaign.sharedProductDefaults ? campaign : undefined).split("\n");
          return (
            <div
              className="large-bundle-member-details"
              {...rotate(key, `${t("Product details")} · ${member.name}`, {
                ...regionStyle(contentPlacement[key]),
              })}
            >
              {lines.map((line, index) => (
                <span
                  key={index}
                  className={
                    index === 0
                      ? "large-bundle-member-name"
                      : /garanc|warrant/i.test(line)
                        ? "large-bundle-member-warranty"
                        : "large-bundle-member-line"
                  }
                >
                  {line}
                </span>
              ))}
              {onEditDetails && (
                <button
                  type="button"
                  data-export-hide="true"
                  className="cs-brochure-edit-specs"
                  aria-label={`Edit set member details: ${member.name}`}
                  onClick={() => onEditDetails(product)}
                >
                  ✎
                </button>
              )}
              {onLayoutRegion && (
                <LayoutHandles
                  product={product}
                  kind={String(key)}
                  placement={contentPlacement[key]}
                  onChange={onLayoutRegion}
                  baseWidth={100}
                  widthScope="parent"
                />
              )}
            </div>
          );
        }}
        controls={
          <div className="large-bundle-edit-controls" data-export-hide="true">
            {onEditDetails && (
              <button type="button" onClick={() => onEditDetails(product)}>
                Edit set
              </button>
            )}
            {onEditImage && (
              <button
                type="button"
                onClick={() => (onEditDetails || onEditImage)(product)}
              >
                Replace images
              </button>
            )}
            {extraImage?.actions}
            {props.onEditColors && (
              <button type="button" onClick={props.onEditColors}>{t("Color circles")}</button>
            )}
            {onEditSavings && (
              <button type="button" onClick={() => onEditSavings(product)}>
                {t("Edit savings badge")}
              </button>
            )}
            {onMove && (
              <button type="button" onClick={() => onMove(product)}>
                Move offer
              </button>
            )}
            {onRemoveProduct && (
              <button type="button" onClick={() => onRemoveProduct(product)}>
                {t("Remove product")}
              </button>
            )}
            {onProductDragStart && (
              <button
                type="button"
                draggable
                aria-label={`Drag set: ${product.name}`}
                onDragStart={(event) => onProductDragStart(product, event)}
              >
                ⠿
              </button>
            )}
          </div>
        }
      />
      <ApplePhotoClearance photoAreaRef={photoAreaRef} enabled={hasApplePhotos(product)} />
      <DefaultSavingsClearance
        photoAreaRef={photoAreaRef}
        enabled={!contentPlacement.saving && !hasApplePhotos(product)}
        reserveScreenLabels={campaign.brochureWorkflowVersion === 1}
      />
    </article>
  );
}

function StandardProductCard({
  onEditColors,
  campaign,
  sourceFrame,
  product,
  photoReplaced = false,
  extraImage,
  quickEdit,
  light = false,
  hero = false,
  interior,
  brandHeaderAtTop = false,
  appleBranding,
  appleResellerWithCopy = false,
  onCampaignAssetChange,
  appearanceTextColor,
  priceLogo,
  installments,
  onEditImage,
  onEditDetails,
  onEditPrice,
  onEditSavings,
  onEditScreen,
  onDropImage,
  onMove,
  onRemoveProduct,
  onPlaceImage,
  onResizeCard,
  onLayoutRegion,
  onReorderDetails,
  onProductChange,
  layout,
  gridIndex,
  gridPlacement,
  onProductDragStart,
  onProductDragEnd,
  onProductDragOver,
  onProductDrop,
  draggingCode,
  dropCode,
}: ProductCardProps) {
  const rotate = useBrochureRotation("product", product.code);
  const editSavingsFromArtwork = campaign.brochureWorkflowVersion === 1 ? undefined : onEditSavings;
  const sharedDefaults = usesSharedProductDefaults(campaign);
  const style = offerStyleFor(campaign, product);
  const savingMode = savingModeFor(campaign, product);
  const legacySavingsWidth = brochureSavingsFrameWidth(product, "default", true);
  const colorGroup = worksheetColorGroup(product);
  const colors = colorGroup?.colors ?? productColors(product);
  const blueReference = usesBlueReferencePrice(product, campaign);
  const conditioner = isAirConditioner(product);
  const worksheet = product.excelSource?.preserveWorksheet === true;
  const excelSpecs = Boolean(excelDetailCell(product));
  const importedSpecs = Array.isArray(product.brochureDetails) || (excelSpecs && !product.autoSpecsDisabled);
  const sourceSpecs = importedSpecs
    ? savedDetailEntries(product) || []
    : (isMobilePhone(product) && !isAppleProduct(product)
        ? mobileDetailEntries(product, { includeFallback: false })
        : conditioner
          ? conditionerDetailEntries(product)
          : isWashingMachine(product)
            ? applianceDetailEntries(product)
            : Object.entries(displaySpecs(product))
      ).filter(
        ([key, value]) =>
          (value || (blueReference && key)) &&
          !/garanc|warrant|ngjyr|colou?r/i.test(key),
      );
  const headlineDetails = conditioner ? conditionerHeadlineDetails(sourceSpecs) : [];
  const headlineKeys = new Set(headlineDetails.map(([key]) => key));
  const allSpecs = conditioner && !worksheet && !product.autoSpecsDisabled && !product.brochureDetailOrderManual
    ? [...headlineDetails, ...sourceSpecs.filter(([key]) => !headlineKeys.has(key))]
    : sourceSpecs;
  const warranty = productWarranty(product);
  const redReference = usesRedReferencePrice(product, campaign);
  const refrigerationPhoto =
    /\b(?:frigorifer\w*|ngrires\w*|friz\w*|refrigerators?|fridges?|freezers?)\b/.test(
      normalize(`${product.subcategory || ""} ${product.name}`),
    );
  const largePhoto = !hasApplePhotos(product) && (
    isTelevision(product) ||
    isCatalogAppliance(product) ||
    refrigerationPhoto
  );
  const desktopMac = isAppleProduct(product) && /\biMac\b/i.test(product.name);
  const allowAnchorDrag = campaign.brochureWorkflowVersion === 1;
  const screenInches = tvScreenInches(product, allowAnchorDrag);
  const otherInches = otherScreenInches(product, allowAnchorDrag);
  const monitor = Boolean(otherInches) && otherScreenKind(product) === "monitor";
  const phoneCorner = usesPhoneCornerAnnotation(product);
  const phonePhoto = isMobilePhone(product);
  const photoSizeRatio = phonePhoto && (!allowAnchorDrag || hasApplePhotos(product)) ? 0.98 : 1;
  const allowScreenArtwork =
    !photoReplaced && !hasApplePhotos(product) && hasEditableScreen(product);
  const inches = photoReplaced ? undefined : screenInches || otherInches;
  const detailPlacement = defaultProductDetailPlacement(product, campaign);
  const sideDetails = detailPlacement === "left" || detailPlacement === "right";
  const productDesign = productDesignFor(campaign);
  const blackFriday = isBlackFridayBrochure(campaign);
  const sharedBlackFridayArtwork = campaign.sharedProductDefaults === true && blackFriday;
  const reference = campaign.brochureReferenceDesign;
  const inheritedFont = reference?.startsWith("drilonin-") &&
    productDesign.typography.font === (reference === "drilonin-shtator" ? "TSTAR" : "SkolaSans");
  const customFont = productDesign.typography.font !== "automatic" && !inheritedFont;
  const resizedDetails = Boolean(product.brochureContentPlacement?.specs?.width ||
    product.brochureContentPlacement?.specs?.height) ||
    Object.entries(product.detailBlockPlacements || {}).some(([key, placement]) =>
      key !== "__brand" && key !== "__colors" && Boolean(placement.width || placement.height));
  const compactDetails = !blackFriday && !resizedDetails;
  const photoBase = defaultPhotoPlacement(
    product,
    campaign,
    detailPlacement,
    hero,
  );
  // Apple's orange price uses HTML, but its current design still uses the
  // same compact warranty/detail row shown in the brochure reference.
  const referenceStrip = redReference || style === "current";
  const selectedWarranty = allSpecs.find(([key, text]) =>
    isWarrantyDetail(key, text) && product.detailBlockPlacements?.[key]?.hidden !== true);
  const reusedWarrantyKey = allSpecs.some(([key, text]) => key === "__warranty" && !isWarrantyDetail(key, text));
  const warrantyKey = reusedWarrantyKey ? selectedWarranty?.[0] || "__warranty-fact" : "__warranty";
  const warrantyInStrip = worksheet || (referenceStrip && !blueReference) || Boolean(selectedWarranty && importedSpecs);
  const selectedSpecs = importedSpecs || product.autoSpecsDisabled;
  const explicitSelection = excelSpecs || product.autoSpecsDisabled;
  const renderProductArtwork = !photoReplaced && (sharedBlackFridayArtwork || !blackFriday ||
    (isBlackCollectionBrochure(campaign) && !Array.isArray(product.productArtworks)));
  const hasPlacedLogo = renderProductArtwork && Boolean(placedBrandLogo(product));
  const eligibleSpecs = renderProductArtwork ? defaultInverterRows(product, campaign, allSpecs) : allSpecs;
  const printableSpecs = eligibleSpecs.filter(
    ([key, value]) => !isWarrantyDetail(key, value) && (selectedSpecs
      ? Boolean(value.trim())
      : /[\p{L}\p{N}]/u.test(detailPlainText(value || key)) &&
        !/^\d[\d.,\s]*\s*€$/u.test(detailPlainText(value)) &&
        (blackFriday || resizedDetails || !isScalarDetail(value) || Boolean(detailCountLabel(product, key, value)))),
  );
  const preferredSpecs = visibleOptionalProductDetails(
    product,
    importedSpecs ? printableSpecs : brochureDefaultDetailEntries(product, printableSpecs),
  );
  const defaultKeys = worksheet && worksheetDetailKeys(product, printableSpecs);
  const legacySpecs = defaultKeys
    ? printableSpecs.filter(([key]) => {
        const hidden = product.detailBlockPlacements?.[key]?.hidden;
        return hidden === undefined ? product.autoSpecsDisabled || defaultKeys.has(key) : !hidden;
      })
    : explicitSelection
      ? visibleOptionalProductDetails(product, printableSpecs)
      : brochureVisibleDetailEntries(preferredSpecs, { maxBlocks: AUTOMATIC_BROCHURE_DETAILS });
  const blueGroups = blueReference && !worksheet && !explicitSelection && !preferredSpecs.some(([key, value]) => manuallyEditedDetail(product, key, value))
    ? blueReferenceDetailGroups(product, preferredSpecs, {
        phone:
          sideDetails && isMobilePhone(product) && !isAppleProduct(product),
        imported: importedSpecs,
      })
    : null;
  const specs = blueGroups
    ? blueGroups.map((group) => [group.key, group.text] as [string, string])
    : legacySpecs;
  const filledDetail = (key: string, value: string, index: number) =>
    defaultDetailFill(campaign, conditioner ? headlineKeys.has(key) : defaultFilledDetail(product, key, value, index));
  const uppercaseDetailIndex = sharedDefaults
    ? specs.findIndex(([key, value], index) => {
        const style = product.detailBlockStyles?.[key];
        return !product.detailBlockPlacements?.[key]?.hidden &&
          (style === "filled" || (style !== "outline" && filledDetail(key, value, index)));
      })
    : 0;
  const hasSpecStrip = specs.length > 0 || Boolean(warranty && warrantyInStrip);
  const changeProduct = onProductChange
    ? (
        field: keyof Product | Partial<Product>,
        value?: Product[keyof Product],
      ) => onProductChange(product, field, value)
    : undefined;
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const imageRef = React.useRef<HTMLImageElement>(null);
  const priceRowRef = React.useRef<HTMLDivElement>(null);
  const { card: cardPlacement, ...regions } = product.brochureContentPlacement || {};
  const contentPlacement = isBlackFridayBrochure(campaign)
    ? Object.fromEntries(
        Object.entries(regions).filter(
          ([key]) => key !== "frame",
        ),
      )
    : regions;
  const nameAtTop =
    brandHeaderAtTop && isAppleProduct(product) && !contentPlacement.details;
  const printedName = colorGroup?.caption ?? brochureProductName(product, undefined, campaign);
  const preserveAppleName = campaign.uppercaseFirstFilledDetail && isAppleProduct(product);
  const displayName = preserveAppleName && !worksheet
    ? formatDetailTextCase(printedName, "original")
    : printedName;
  const printedCode = product.brochureCode?.trim() ?? "";
  const showCode =
    printedCode.trim() !== "" &&
    normalize(printedCode).replace(/\W/g, "") !==
      normalize(product.name).replace(/\W/g, "");
  const gesture = React.useRef<ImageGesture | CardGesture | null>(null);
  const [imageReady, setImageReady] = React.useState(0);
  const originalPhoto = product.image && isTelevision(product)
    ? screenGeometryImageUrl(product.image)
    : product.image;
  const [localCutout, setLocalCutout] = React.useState<{ source: string; image: string }>();
  const refinePhoto = product.excelSource?.refineCutout ||
    (campaign.brochureWorkflowVersion === 1 && isGroomingPhoto(product.name));
  const canUseLocalCutout = !hasApplePhotos(product) &&
    !(sharedDefaults && product.brochureImageManual) &&
    (refinePhoto || Boolean(driloninDesign(campaign)) ||
      Boolean(product.aiOriginalImage || product.imageSearch) ||
      !(product.skipAiCutout && product.aiReviewedImageSource === product.image));
  const displayedPhoto = canUseLocalCutout && localCutout?.source === originalPhoto
    ? localCutout?.image
    : originalPhoto;
  const [placement, setPlacement] = React.useState(
    product.brochureImagePlacement || null,
  );
  const [size, setSize] = React.useState(
    cardSize(product, layout || "classic8", gridIndex),
  );
  React.useEffect(
    () => setPlacement(product.brochureImagePlacement || null),
    [product.brochureImagePlacement],
  );
  React.useEffect(
    () => setSize(cardSize(product, layout || "classic8", gridIndex)),
    [product.brochureCardSize, layout, gridIndex],
  );
  const manualPhoto = Boolean(placement &&
    (placement.x !== 50 || placement.y !== 50 || placement.scale !== 1));
  const fittedPhotoFrame = productDesign.photo.mode !== "custom" &&
    (product.brochureImagePlacement?.fittedFrame === true ||
      !product.brochureImagePlacement ||
      (interior && product.brochureImagePlacement.fittedFrame !== false));
  const allowPhotoOverflow = placement?.allowOverflow === true;
  const wifiBadge = campaign.wifiAbovePhoto && renderProductArtwork && !placement
    ? effectiveProductArtworks(product, campaign).find(autoWifiBadge)
    : undefined;
  const fittedImagePlacement = useProductImageFit({
    topClearanceRatio: wifiBadge ? (wifiBadge.width ?? 10) * wifiClearanceRatio / 100 : 0,
    imageRef,
    wrapRef,
    source: displayedPhoto,
    ready: imageReady,
    placement: placement
      ? { ...photoBase, ...placement }
      : productDesign.photo.mode === "custom"
        ? photoBase
        : null,
    base: photoBase,
    externalAnnotation: Boolean(inches && otherInches),
    keepAboveCaption: !sideDetails,
    allowOverflow: allowPhotoOverflow,
    fitAvailableFrame: sharedDefaults && !placement && !sourceFrame?.photo &&
      productDesign.photo.mode === "automatic",
    maximize: allowAnchorDrag && !placement && !sideDetails && !sourceFrame?.photo &&
      (!hasApplePhotos(product) || phonePhoto) && productDesign.photo.mode === "automatic"
      ? phonePhoto ? "phone" : isTelevision(product) ? "tv" : largePhoto || /rroba(?:larese|tharese)/i.test(normalize(product.name)) ? "appliance" : "standard"
      : undefined,
    sizeRatio: photoSizeRatio,
  });
  const photoRotation = rotate("photo", `${t("Product photo")} · ${product.name}`, {
    transformOrigin: `${fittedImagePlacement.x}% ${fittedImagePlacement.y}%`,
  });
  const photoCanvasBounds = React.useCallback(() => {
    const image = imageRef.current;
    if (!image) return undefined;
    // Screen overlays and resize coordinates are local to the photo group.
    return measureWithoutRotation(image.parentElement, () => image.getBoundingClientRect());
  }, []);
  function displayedPhotoPlacement(image: HTMLImageElement, imageRect: DOMRect, area: DOMRect) {
    const areaWidth = wrapRef.current?.offsetWidth;
    return {
      x: ((imageRect.left - area.left + imageRect.width / 2) / area.width) * 100,
      y: ((imageRect.top - area.top + imageRect.height / 2) / area.height) * 100,
      scale: image.offsetWidth && areaWidth
        ? (imageRect.width * areaWidth) / (image.offsetWidth * area.width * photoSizeRatio)
        : fittedImagePlacement.scale / photoSizeRatio,
    };
  }
  function beginImageGesture(
    event:
      | React.PointerEvent<HTMLButtonElement>
      | React.PointerEvent<HTMLImageElement>,
    type: "move" | "scale",
  ) {
    if (!onPlaceImage) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const imageRect = photoCanvasBounds();
    const image = imageRef.current;
    if (!imageRect || !image || !rect.width || !rect.height) return;
    gesture.current = {
      type,
      x: event.clientX,
      y: event.clientY,
      rect,
      rotation: photoRotation["data-rotation-angle"] || 0,
      corner: (event.currentTarget.dataset.resizeCorner ||
        "bottom-right") as ResizeCorner,
      imageRect,
      visibleRect: containedPhotoBox(
        imageRect, image.naturalWidth, image.naturalHeight, visibleImageBounds(image),
      ),
      initial: displayedPhotoPlacement(image, imageRect, rect),
    };
    event.currentTarget
      .closest(".cs-page-preview")
      ?.classList.add("dragging-guides");
  }
  function moveImageGesture(event: { clientX: number; clientY: number }) {
    const action = gesture.current;
    if (!action || action.type === "card") return;
    const dx = event.clientX - action.x;
    const dy = event.clientY - action.y;
    if (Math.hypot(dx, dy) < 4 && !action.moved) return;
    action.moved = true;
    action.next =
      action.type === "move"
        ? {
            ...action.initial,
            x: action.initial.x + (dx / action.rect.width) * 100,
            y: action.initial.y + (dy / action.rect.height) * 100,
          }
        : (() => {
            const frame = action.visibleRect;
            const image = action.imageRect;
            if (!frame?.width || !frame.height || !image) return action.initial;
            const radians = (action.rotation * Math.PI) / 180;
            const localX = dx * Math.cos(radians) + dy * Math.sin(radians);
            const localY = dy * Math.cos(radians) - dx * Math.sin(radians);
            const next = resizeFromCorner(
              {
                x: frame.left - action.rect.left,
                y: frame.top - action.rect.top,
                width: frame.width,
                height: frame.height,
              },
              localX,
              localY,
              action.corner,
              {
                lockAspect: true,
                minWidth: (frame.width * 0.2) / action.initial.scale,
                maxWidth: (frame.width * 20) / action.initial.scale,
              },
            );
            const scale = next.width / frame.width;
            const offsetX = image.left + image.width / 2 - frame.left - frame.width / 2;
            const offsetY = image.top + image.height / 2 - frame.top - frame.height / 2;
            return {
              x: ((next.x + next.width / 2 + offsetX * scale) / action.rect.width) * 100,
              y: ((next.y + next.height / 2 + offsetY * scale) / action.rect.height) * 100,
              scale: action.initial.scale * scale,
            };
          })();
    setPlacement({ ...action.next, allowOverflow: true });
  }
  function endImageGesture(
    event: React.PointerEvent<HTMLElement>,
    cancelled = false,
  ) {
    if (!gesture.current || gesture.current.type === "card") return;
    const next = gesture.current.next;
    event.stopPropagation();
    event.currentTarget
      .closest(".cs-page-preview")
      ?.classList.remove("dragging-guides");
    gesture.current = null;
    if (cancelled) setPlacement(product.brochureImagePlacement || null);
    else if (next)
      onPlaceImage?.(product, {
        ...next,
        allowOverflow: true,
        ...(fittedPhotoFrame ? { fittedFrame: true } : {}),
      });
  }
  function beginCardGesture(event: React.PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const grid = event.currentTarget.closest(".brochure-products");
    if (!grid) return;
    const rect = grid.getBoundingClientRect();
    const config = layoutGrid(layout || "classic8");
    gesture.current = {
      type: "card",
      x: event.clientX,
      y: event.clientY,
      width: rect.width / config.columns,
      height: rect.height / config.rows,
      initial: size,
      config,
    };
    event.currentTarget
      .closest(".cs-page-preview")
      ?.classList.add("dragging-guides");
  }
  function moveCardGesture(event: { clientX: number; clientY: number }) {
    const action = gesture.current;
    if (action?.type !== "card") return;
    action.next = {
      width: Math.max(
        1,
        Math.min(
          action.config.columns,
          action.initial.width +
            Math.round((event.clientX - action.x) / action.width),
        ),
      ),
      height: Math.max(
        1,
        Math.min(
          action.config.rows,
          action.initial.height +
            Math.round((event.clientY - action.y) / action.height),
        ),
      ),
    };
    setSize(action.next);
  }
  function endCardGesture(
    event: React.PointerEvent<HTMLButtonElement>,
    cancelled = false,
  ) {
    if (gesture.current?.type !== "card") return;
    const next = gesture.current.next;
    event.stopPropagation();
    gesture.current = null;
    event.currentTarget
      .closest(".cs-page-preview")
      ?.classList.remove("dragging-guides");
    if (cancelled) setSize(cardSize(product, layout || "classic8", gridIndex));
    else if (next) onResizeCard?.(product, next);
  }
  const [screenCorner, writeScreenCorner] = React.useState<{
    top: number;
    left?: number;
    right?: number;
    width?: number;
    height?: number;
    guides?: boolean;
  } | null>(null);
  const [screenOverlay, writeScreenOverlay] =
    React.useState<React.CSSProperties | null>(null);
  const setScreenCorner = React.useCallback(
    (next: typeof screenCorner) =>
      writeScreenCorner((current) => stableMeasurement(current, next)),
    [],
  );
  const setScreenOverlay = React.useCallback(
    (next: React.CSSProperties | null) =>
      writeScreenOverlay((current) => stableMeasurement(current, next)),
    [],
  );
  React.useLayoutEffect(() => {
    const area = wrapRef.current;
    const image = imageRef.current;
    const showScreen = allowScreenArtwork && Boolean(product.screenArtwork?.image);
    if (!area || !image || (!inches && !showScreen)) {
      setScreenCorner(null);
      setScreenOverlay(null);
      return;
    }
    const update = () => {
      // Apple clearance can translate and scale the whole photo group.
      // Measure in the label's containing block so it inherits that fit once.
      const anchor = allowAnchorDrag && otherInches && hasApplePhotos(product) && image.parentElement
        ? image.parentElement : area;
      const wrap = measureWithoutRotation(anchor, () => anchor.getBoundingClientRect());
      const frame = photoCanvasBounds();
      if (!frame?.width || !frame.height || !wrap.width || !wrap.height ||
          !image.naturalWidth || !image.naturalHeight) return;
      const style = getComputedStyle(anchor);
      const scaleX = wrap.width / (parseFloat(style.width) || wrap.width);
      const scaleY = wrap.height / (parseFloat(style.height) || wrap.height);
      const canvas = {
        left: (frame.left - wrap.left) / scaleX,
        top: (frame.top - wrap.top) / scaleY,
        width: frame.width / scaleX,
        height: frame.height / scaleY,
      };
      const photo = containedPhotoBox(canvas, image.naturalWidth, image.naturalHeight);
      const inPhoto = (box: { x: number; y: number; width: number; height: number }) => ({
        left: photo.left + box.x * photo.width,
        top: photo.top + box.y * photo.height,
        width: box.width * photo.width,
        height: box.height * photo.height,
      });
      const overlayBox = showScreen
        ? isTelevision(product)
          ? detectedTelevisionScreenBox(product, image)
          : televisionScreenBox(product, image)
        : null;
      setScreenOverlay(overlayBox ? inPhoto(overlayBox) : null);
      if (!inches) return;
      if (screenInches) {
        const panel = overlayBox ?? televisionScreenForAnnotation(product, image);
        setScreenCorner(panel ? televisionAnnotationBaseBox(inPhoto(panel)) : null);
      } else {
        const visiblePhoto = containedPhotoBox(
          canvas, image.naturalWidth, image.naturalHeight, visibleImageBounds(image),
        );
        if (monitor) {
          const page = area.closest(".brochure-page")?.getBoundingClientRect();
          const top = page ? (page.top - wrap.top + page.width * 0.01) / scaleY : undefined;
          setScreenCorner(monitorAnnotationBaseBox(visiblePhoto, top, Math.max(1, product.screenAnnotationPlacement?.scale || 1)));
        } else {
          setScreenCorner(phoneCorner ? phoneAnnotationBaseBox(visiblePhoto) : deviceAnnotationBox(product, visiblePhoto, image, allowAnchorDrag));
        }
      }
    };
    const card = area.closest(".brochure-product");
    area.addEventListener("brochure-photo-clearance", update);
    card?.addEventListener("brochure-photo-clearance", update);
    image.addEventListener("load", update);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(area);
    observer?.observe(image);
    update();
    return () => {
      observer?.disconnect();
      area.removeEventListener("brochure-photo-clearance", update);
      card?.removeEventListener("brochure-photo-clearance", update);
      image.removeEventListener("load", update);
    };
  }, [
    allowScreenArtwork,
    allowAnchorDrag,
    inches,
    screenInches,
    phoneCorner,
    monitor,
    product.screenAnnotationPlacement,
    product.screenArtwork,
    displayedPhoto,
    imageReady,
    fittedImagePlacement,
    photoCanvasBounds,
    setScreenCorner,
    setScreenOverlay,
  ]);
  const detailRowOrder = (key: React.Key | null | undefined) => {
    const index = allSpecs.findIndex(([sourceKey, value]) =>
      key === warrantyKey
        ? isWarrantyDetail(sourceKey, value)
        : sourceKey === key,
    );
    return index < 0 ? allSpecs.length : index;
  };
  const colorsWithBrand =
    Boolean(driloninDesign(campaign)) && !product.detailBlockPlacements?.__colors;
  const colorsWithReseller = colorsWithBrand && appleBranding === "offer" && !hasPlacedLogo;
  const colorsAboveDetails =
    blueReference && !colorsWithBrand && !product.detailBlockPlacements?.__colors;
  const showColors = colorGroup
    ? !product.hideColors && colors.length > 0
    : showProductColors(product, colors.length);
  const colorsRow = showColors && (
    <ProductDetailBlock
      product={product}
      detailKey="__colors"
      className={`brochure-colors ${blueReference ? "blue-reference-colors" : ""} ${colorsWithBrand ? "brochure-colors-above-brand" : ""}`}
      onChange={changeProduct}
      onEdit={onEditColors}
      onRemove={
        changeProduct ? () => changeProduct("hideColors", true) : undefined
      }
      aria-label={`Ngjyrat: ${colors.map((color) => color.name).join(", ")}`}
    >
      {colors.map((color) => (
        <i
          key={color.id || color.name}
          className="brochure-color-dot"
          title={color.name}
          data-variant-code={colorGroup || product.brochureColorSwatches
            ? color.variantCode
            : product.brochureVariants?.find((variant) => variant.color?.name === color.name)?.code}
          {...rotate(`color:${color.id || color.name}`, color.name, { backgroundColor: color.hex })}
        />
      ))}
    </ProductDetailBlock>
  );
  const warrantyLine =
    warranty && !warrantyInStrip ? (
      <ProductDetailBlock
        product={product}
        detailKey={warrantyKey}
        className={`brochure-warranty-line ${nameAtTop ? "brochure-product-top-warranty" : ""}`}
        onChange={changeProduct}
        onEdit={
          onEditDetails ? () => onEditDetails(product, selectedWarranty?.[0] || warrantyKey) : undefined
        }
        onRemove={
          changeProduct ? () => changeProduct("hideWarranty", true) : undefined
        }
      >
        <DetailText>{`${warranty.count} ${warranty.unit} GARANCION`}</DetailText>
      </ProductDetailBlock>
    ) : null;
  const appleReseller = appleBranding === "offer" && !hasPlacedLogo && (
    <AppleOfferBranding
      campaign={campaign}
      product={product}
      onChange={onCampaignAssetChange}
      colors={colorsWithReseller ? colorsRow : undefined}
      inCopy={appleResellerWithCopy}
    />
  );
  return (
    <article
      {...quickEdit?.events}
      data-product-code={String(product.code)}
      data-manual-photo={manualPhoto ? "true" : undefined}
      data-roomy-details={allowAnchorDrag && interior && compactDetails && !sideDetails && !contentPlacement.specs && !sourceFrame?.specs ? "true" : undefined}
      data-large-photo={largePhoto ? "true" : undefined}
      data-tall-photo={
        interior && (refrigerationPhoto || desktopMac) ? "true" : undefined
      }
      data-laundry-photo={interior && supportsCapacityLabel(product) &&
        productDesign.photo.mode !== "custom" && !sideDetails &&
        !contentPlacement.details && !contentPlacement.price && !sourceFrame?.photo
          ? "true" : undefined}
      data-cover-card-default={
        !Object.values(contentPlacement).some(Boolean) ? "true" : undefined
      }
      data-blue-reference-defaults={blueReference ? "true" : undefined}
      data-default-photo={
        !placement && fittedPhotoFrame ? "true" : undefined
      }
      data-fitted-photo-frame={fittedPhotoFrame ? "true" : undefined}
      data-default-bottom-row={
        blueReference &&
        !contentPlacement.price &&
        !contentPlacement.details &&
        !product.detailBlockPlacements?.__brand
          ? "true"
          : undefined
      }
      className={`brochure-product ${isBlackFridayBrochure(campaign) ? "black-friday-offer" : ""} style-${style} ${redReference ? "red-reference-offer" : ""} ${blueReference ? "blue-reference-offer" : ""} ${sideDetails ? `details-${detailPlacement}` : ""} ${isAirConditioner(product) ? "conditioner-offer" : ""} ${hero ? "hero" : ""} ${screenInches ? "has-tv-inch-ribbon" : otherInches ? "has-screen-annotation" : ""} ${draggingCode === String(product.code) ? "cs-product-dragging" : ""} ${dropCode === String(product.code) ? "cs-product-drop-target" : ""}`}
      onDragOver={(event) => {
        if (
          [...event.dataTransfer.types].includes(
            "application/x-brochure-details-placement",
          )
        )
          event.preventDefault();
        else onProductDragOver?.(product, event);
      }}
      onDrop={(event) => {
        if (
          [...event.dataTransfer.types].includes(
            "application/x-brochure-details-placement",
          )
        ) {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.classList.remove("cs-details-dragging");
        } else onProductDrop?.(product, event);
      }}
      onDragEnd={onProductDragEnd}
      data-custom-product-font={
        customFont ? "true" : undefined
      }
      data-brochure-product-font={!blackFriday && !customFont ? "true" : undefined}
      data-product-divider-hidden={
        !productDesign.divider.visible ? "true" : undefined
      }
      data-apple-product={isAppleProduct(product) ? "true" : undefined}
      data-default-layout={
        redReference && !Object.values(contentPlacement).some(Boolean)
          ? "true"
          : undefined
      }
      style={{
        position: "relative",
        ...productTypographyStyle(campaign),
        ...(blueReference && light
          ? {
              color: appearanceTextColor || "#000",
              "--brochure-foreground": appearanceTextColor || "#000",
            }
          : {}),
        ...(onResizeCard ||
        product.brochureCardSize ||
        (layout && mixedProductRows(layout)) ||
        layout === "feature3"
          ? { gridColumn: `span ${size.width}`, gridRow: `span ${size.height}` }
          : {}),
        ...gridPlacement,
        ...productCardLayoutStyle(cardPlacement),
        "--detail-strip-columns": Math.max(
          1,
          specs.length + Number(Boolean(warranty && warrantyInStrip)),
        ),
      }}
    >
      {extraImage?.fileInput}
      {quickEdit?.editor}
      {!appleResellerWithCopy && appleReseller}
      {nameAtTop && (
        <span
          className="brochure-product-top-name"
          data-product-name="true"
          data-preserve-product-case={worksheet || preserveAppleName || undefined}
          {...rotate("name", `${t("Product name")} · ${product.name}`)}
          {...inlineText(
            displayName,
            t("Product name"),
            changeProduct ? (value) => changeProduct("name", value) : undefined,
          )}
        >
          {displayName}
        </span>
      )}
      {nameAtTop && warrantyLine}
      {onEditImage && (
        <MissingCatalogNotice
          product={product}
          variant="badge"
          onOpenEditor={() => onEditImage(product)}
        />
      )}
      <div
        className={`brochure-product-image-wrap ${product.showImage === false ? "brochure-photo-hidden" : ""}`}
        data-external-inches={allowAnchorDrag && otherInches ? true : undefined}
        data-auto-photo={allowAnchorDrag && !placement && !sideDetails && !sourceFrame?.photo &&
          (!hasApplePhotos(product) || phonePhoto) && productDesign.photo.mode === "automatic" ? "true" : undefined}
        ref={wrapRef}
        onPointerMove={onPlaceImage ? moveImageGesture : undefined}
        onPointerUp={onPlaceImage ? endImageGesture : undefined}
        onPointerCancel={
          onPlaceImage ? (event) => endImageGesture(event, true) : undefined
        }
        onLostPointerCapture={
          onPlaceImage ? (event) => endImageGesture(event, true) : undefined
        }
        onDragEnter={
          onDropImage
            ? (event) => {
                if ([...event.dataTransfer.types].includes("Files"))
                  event.currentTarget.classList.add("cs-image-drop-active");
              }
            : undefined
        }
        onDragLeave={
          onDropImage
            ? (event) => {
                if (
                  !event.currentTarget.contains(
                    event.relatedTarget instanceof Node
                      ? event.relatedTarget
                      : null,
                  )
                )
                  event.currentTarget.classList.remove("cs-image-drop-active");
              }
            : undefined
        }
        onDragOver={
          onDropImage
            ? (event) => {
                if ([...event.dataTransfer.types].includes("Files")) {
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = "copy";
                }
              }
            : undefined
        }
        onDrop={
          onDropImage
            ? (event) => {
                event.currentTarget.classList.remove("cs-image-drop-active");
                const file = [...event.dataTransfer.files][0];
                if (file) {
                  event.preventDefault();
                  event.stopPropagation();
                  onDropImage(product, file);
                }
              }
            : undefined
        }
      >
        {!photoReplaced &&
          !(campaign.brochureWorkflowVersion === 1 && product.showImage === false) &&
          !isBundleOffer(product) &&
          (product.image ? (
            <div
              className="apple-photo-clearance-primary"
              {...photoRotation}
              data-apple-photo-clearance={
                hasApplePhotos(product) && !allowPhotoOverflow ? "true" : undefined
              }
              data-apple-photo-manual={
                hasApplePhotos(product) && hasManualApplePhotoPlacement(product)
                  ? "true"
                  : undefined
              }
            >
              <img
                className="brochure-product-image"
                data-brochure-photo-source={displayedPhoto !== originalPhoto ? originalPhoto : undefined}
                data-rotation-bounds="true"
                draggable={false}
                ref={imageRef}
                src={displayedPhoto}
                crossOrigin={
                  isTelevision(product) && displayedPhoto === originalPhoto
                    ? "use-credentials"
                    : undefined
                }
                alt={product.name}
                loading="eager"
                referrerPolicy="no-referrer"
                onLoad={(event) => {
                  if (canUseLocalCutout && originalPhoto && displayedPhoto === originalPhoto) {
                    const image = productPhotoWithoutPlainBackdrop(event.currentTarget, allowAnchorDrag && (isDishwasher(product) || largePhoto || /\b(?:furre|furra|oven)\b/.test(normalize(product.name))), refinePhoto);
                    if (image) setLocalCutout({ source: originalPhoto, image });
                  }
                  setImageReady((value) => value + 1);
                }}
                style={{
                  left: `${fittedImagePlacement.x}%`,
                  top: `${fittedImagePlacement.y}%`,
                  transform: `translate(-50%, -50%) scale(${fittedImagePlacement.scale})`,
                }}
                onPointerDown={
                  onPlaceImage
                    ? (event) => beginImageGesture(event, "move")
                    : undefined
                }
                onPointerMove={onPlaceImage ? moveImageGesture : undefined}
                onPointerUp={onPlaceImage ? endImageGesture : undefined}
                onPointerCancel={
                  onPlaceImage
                    ? (event) => endImageGesture(event, true)
                    : undefined
                }
                onLostPointerCapture={
                  onPlaceImage
                    ? (event) => endImageGesture(event, true)
                    : undefined
                }
              />
              {allowScreenArtwork &&
                product.screenArtwork?.image &&
                screenOverlay && (
                  <img
                    className="brochure-screen-image"
                    src={product.screenArtwork.image}
                    alt=""
                    aria-hidden="true"
                    {...rotate("screen-image", `${t("Screen image")} · ${product.name}`, {
                      ...screenOverlay,
                      objectFit: screenArtworkFit(product),
                      background: "#000",
                    })}
                  />
                )}
              {inches &&
                (!screenInches ||
                  product.screenArtwork?.image ||
                  !tvInchesEmbedded(product)) && (
                  <EditableScreenAnnotation
                    product={product}
                    anchorToPhoto
                    allowAnchorDrag={allowAnchorDrag}
                    monitor={monitor}
                    televisionVariant={isBlackFridayBrochure(campaign) ? "black-friday" : "default"}
                    onChange={changeProduct}
                    inches={inches}
                    type={
                      screenInches ? "television" : phoneCorner ? "phone" : "other"
                    }
                    className="brochure-inch-label"
                    style={
                      screenCorner ? { ...screenCorner } : { visibility: "hidden" }
                    }
                  />
                )}
            </div>
          ) : onEditImage && product.catalogMissing ? (
            <MissingCatalogNotice
              product={product}
              variant="placeholder"
              onUploadImage={() => onEditImage(product)}
            />
          ) : (
            <div className="brochure-image-empty" data-export-hide="true">
              Foto e produktit
            </div>
          ))}
        {validSale(product) && (redReference || usesOnlineSavingsCircle(campaign)) && (
          <RedReferenceSavings
            brochure
            variant={
              isBlackFridayBrochure(campaign) ? "black-friday" : "default"
            }
            product={product}
            savingMode={savingMode}
            defaultTextColor={usesOnlineSavingsCircle(campaign) ? ONLINE_SAVINGS_TEXT : undefined}
            className="brochure-red-reference-saving"
            onEditSavings={editSavingsFromArtwork}
            style={{
              ...(campaign.brochureFooter?.style === "reference" &&
              hero &&
              screenOverlay &&
              !contentPlacement.saving
                ? {
                    left:
                      Number(screenOverlay.left) + Number(screenOverlay.width),
                    top:
                      Number(screenOverlay.top) +
                      Number(screenOverlay.height) * 0.58,
                    right: "auto",
                    width: "9cqw",
                    transform: "translate(-50%, -50%)",
                  }
                : {}),
              ...savingRegionStyle(contentPlacement.saving),
              ...defaultRegionScale(
                campaign,
                "saving",
                contentPlacement.saving,
              ),
            }}
          >
            <SavingsHandles product={product} onChange={onLayoutRegion} />
          </RedReferenceSavings>
        )}
        {validSale(product) &&
          savingMode !== "none" &&
          !usesRedReferencePrice(product, campaign) &&
          !usesBlueReferencePrice(product, campaign) &&
          contentPlacement.saving?.hidden !== true &&
          (style === "current" || style === "minimal") && (
            <span
              className="brochure-saving"
              data-saving-manual={manualSaving(product) ? "true" : undefined}
            {...rotate("saving", `${t("Savings badge")} · ${product.name}`, {
                ...savingRegionStyle(contentPlacement.saving),
                ...defaultRegionScale(
                  campaign,
                  "saving",
                  contentPlacement.saving,
                ),
                ...(legacySavingsWidth && { width: legacySavingsWidth }),
              })}
              aria-label={
                savingMode === "percentage"
                  ? `Zbritje ${discount(product.regular, product.sale)} për qind`
                  : `Kurseni ${money(Number(product.regular) - Number(product.sale))} euro`
              }
              role={editSavingsFromArtwork ? "button" : undefined}
              tabIndex={editSavingsFromArtwork ? 0 : undefined}
              onClick={editSavingsFromArtwork ? () => editSavingsFromArtwork(product) : undefined}
              onKeyDown={
                editSavingsFromArtwork
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        editSavingsFromArtwork(product);
                      }
                    }
                  : undefined
              }
            >
              <SavingsCircleArtwork
                product={product}
                savingMode={savingMode}
                legacyFrame
              />
              <SavingsHandles product={product} onChange={onLayoutRegion} />
            </span>
          )}
        {onEditImage && (
          <button
            type="button"
            className="cs-brochure-edit-image"
            onClick={() => onEditImage(product)}
            aria-label={`${t("Change image")}: ${product.name}`}
          >
            <span>{t("Change image")}</span>
          </button>
        )}
      </div>
      {onPlaceImage && product.image && !photoReplaced && !isBundleOffer(product) &&
        !(campaign.brochureWorkflowVersion === 1 && product.showImage === false) && (
        <ImageCornerHandles
          imageRef={imageRef}
          areaRef={wrapRef}
          revision={`${photoRotation["data-rotation-angle"]}:${JSON.stringify(fittedImagePlacement)}`}
          label={`${t("Image")}: ${product.name}`}
          onResizeStep={(factor) => {
            const area = wrapRef.current?.getBoundingClientRect();
            const image = imageRef.current;
            const bounds = photoCanvasBounds();
            if (!area?.width || !area.height || !image || !bounds) return;
            const current = displayedPhotoPlacement(image, bounds, area);
            const next = {
              ...current,
              allowOverflow: true,
              scale: Math.min(20, Math.max(.2, current.scale * factor)),
              ...(fittedPhotoFrame ? { fittedFrame: true } : {}),
            };
            setPlacement(next);
            onPlaceImage(product, next);
          }}
          onStart={(event) => beginImageGesture(event, "scale")}
          onMove={moveImageGesture}
          onEnd={endImageGesture}
          onCancel={(event) => endImageGesture(event, true)}
        />
      )}
      {(onEditImage || onEditDetails || onEditColors || onEditSavings || onMove || onRemoveProduct) && (
        <ActionMenu
          portal
          portalClassName="cs-product-menu-popover"
          className="cs-product-tools"
          triggerLabel={`${t("Edit product")}: ${product.name}`}
          hideOnExport
          label={<EditorIcon name="edit" />}
        >
          {onEditImage && (
            <button
              type="button"
              onClick={() => onEditImage(product)}
              title={t("Change image")}
              aria-label={`${t("Change image")}: ${product.name}`}
            >
              <EditorIcon name="image" />
              {t("Change image")}
            </button>
          )}
          {extraImage?.actions}
          {onEditColors && (
            <button type="button" onClick={onEditColors}>
              <EditorIcon name="palette" /> {t("Color circles")}
            </button>
          )}
          {onEditSavings && (
            <button type="button" onClick={() => onEditSavings(product)}>
              <EditorIcon name="edit" /> {t("Edit savings badge")}
            </button>
          )}
          {onEditScreen && hasEditableScreen(product) && (
            <button
              type="button"
              onClick={() => onEditScreen(product)}
              title={t("Image inside the screen")}
              aria-label={`${t("Image inside the screen")}: ${product.name}`}
            >
              <EditorIcon name="screen" />
              {t("TV wallpaper")}
            </button>
          )}
          {onEditDetails && (
            <button
              type="button"
              onClick={() => onEditDetails(product)}
              title={t("Edit product details")}
              aria-label={`${t("Edit product details")}: ${product.name}`}
            >
              <EditorIcon name="edit" />
              {t("Product details")}
            </button>
          )}
          {onMove && (
            <button
              type="button"
              onClick={() => onMove(product)}
              title={t("Move product to another page")}
              aria-label={`${t("Move product to another page")}: ${product.name}`}
            >
              <EditorIcon name="move" />
              {t("Move to another page")}
            </button>
          )}
          {onProductDragStart && (
            <span
              draggable="true"
              role="button"
              tabIndex={0}
              onDragStart={(event) => onProductDragStart(product, event)}
              onKeyDown={(event) => {
                if ((event.key === "Enter" || event.key === " ") && onMove) {
                  event.preventDefault();
                  onMove(product);
                }
              }}
              title={t("Drag to reorder or move to a page")}
              aria-label={`${t("Drag to reorder or move to a page")}: ${product.name}`}
            >
              <EditorIcon name="drag" />
              {t("Drag to reorder")}
            </span>
          )}
          {onRemoveProduct && (
            <button
              type="button"
              className="cs-product-menu-remove"
              onClick={() => onRemoveProduct(product)}
              aria-label={`${t("Remove product")}: ${product.name}`}
            >
              <EditorIcon name="trash" />
              {t("Remove product")}
            </button>
          )}
        </ActionMenu>
      )}
      <ApplePhotoClearance photoAreaRef={wrapRef} enabled={hasApplePhotos(product)} />
      <DefaultSavingsClearance
        key={`${redReference}-${blueReference}-${validSale(product)}`}
        photoAreaRef={wrapRef}
        enabled={!hasApplePhotos(product)}
        reserveScreenLabels={campaign.brochureWorkflowVersion === 1}
      />
      {colorsAboveDetails && colorsRow}
      <BlueReferenceDetailAlignment
        key={`${blueReference}-${validSale(product)}-${contentPlacement.saving?.hidden}`}
        photoAreaRef={wrapRef}
        enabled={blueReference && !sideDetails && !contentPlacement.specs}
      />
      <div className="brochure-product-bottom" ref={priceRowRef}>
        <div
          className="brochure-product-copy"
          {...rotate("copy", `${t("Product details")} · ${product.name}`, regionStyle(contentPlacement.details))}
          data-copy-frame-manual={
            contentPlacement.details || product.detailBlockPlacements?.__brand
              ? "true"
              : undefined
          }
        >
          {!colorsAboveDetails && !colorsWithReseller && colorsRow}
          {appleResellerWithCopy && appleReseller}
          {!colorGroup && isBundleOffer(product) && <BundleVariantColors product={product} showNames={false} />}
          {!appleBranding && (!brandHeaderAtTop ||
            !isAppleProduct(product) ||
            product.hideBrandLogo === false ||
            product.brandLogo) && (
            <ProductBrandArtwork
              campaign={campaign}
              product={product}
              placedLogo={hasPlacedLogo}
              onChange={changeProduct}
            />
          )}
          {!nameAtTop && (
            <span
              data-product-name="true"
              data-preserve-product-case={worksheet || preserveAppleName || undefined}
              {...rotate("name", `${t("Product name")} · ${product.name}`)}
              {...inlineText(
                displayName,
                t("Product name"),
                changeProduct
                  ? (value) => changeProduct("name", value)
                  : undefined,
              )}
            >
              {displayName}
            </span>
          )}
          {!nameAtTop && warrantyLine}
          {showCode && (
            <small
              className="brochure-product-code"
              {...rotate("code", `${t("Product code in brochure")} · ${product.name}`)}
              data-manual-code={
                product.brochureCode?.trim() ? "true" : undefined
              }
              {...inlineText(
                printedCode,
                t("Product code in brochure"),
                changeProduct
                  ? (value) => changeProduct("brochureCode", value)
                  : undefined,
              )}
            >
              {printedCode}
            </small>
          )}
          {onEditDetails && (
            <button
              type="button"
              className="cs-brochure-edit-details"
              onClick={() => onEditDetails(product)}
              aria-label={`${t("Edit product details")}: ${product.name}`}
            >
              <span>{t("Edit details")}</span>
            </button>
          )}
          {onLayoutRegion && (
            <LayoutHandles
              product={product}
              kind="details"
              placement={contentPlacement.details}
              onChange={onLayoutRegion}
              baseWidth={56}
            />
          )}
        </div>
        <Price
          campaign={campaign}
          product={product}
          light={light}
          priceLogo={priceLogo}
          installments={installments}
          style={style}
          savingMode={savingMode}
          placement={contentPlacement.price}
          onLayoutRegion={onLayoutRegion}
          onEditPrice={onEditPrice}
          onEditSavings={onEditSavings}
          interior={interior}
        />
        <ProductNameDivider
          rowRef={priceRowRef}
          firstLine
          compactCaption={!nameAtTop && !sideDetails && !resizedDetails &&
            !contentPlacement.details && !contentPlacement.price && !sourceFrame?.specs}
          alignName={
            (!isBlackFridayBrochure(campaign) || isBlackCollectionBrochure(campaign)) &&
            !contentPlacement.details
          }
          defaults={productDesign.divider}
        />
      </div>
      {(hasSpecStrip || (interior && !sideDetails && !blackFriday)) && (
        <div
          className={`brochure-specs ${importedSpecs ? "brochure-imported-specs" : ""}`}
          {...rotate("specs", `${t("Specifications")} · ${product.name}`, regionStyle(contentPlacement.specs))}
          data-detail-layout={sideDetails ? detailPlacement : "strip"}
          data-empty-details={!hasSpecStrip ? "true" : undefined}
          aria-hidden={!hasSpecStrip ? true : undefined}
          data-compact-details={compactDetails ? "true" : undefined}
          data-detail-frame-manual={
            contentPlacement.specs &&
            (contentPlacement.specs.height ||
              (contentPlacement.specs.width &&
                contentPlacement.specs.width !== 100))
              ? "true"
              : undefined
          }
          data-blue-default-groups={blueGroups ? "true" : undefined}
        >
          {[
            ...specs.map(([key, value], index) => (
              <ProductDetailBlock
                key={key}
                product={product}
                detailKey={key}
                respectDetailCase={worksheet || campaign.uppercaseFirstFilledDetail}
                uppercaseWhenFilled={!worksheet && campaign.uppercaseFirstFilledDetail && index === uppercaseDetailIndex &&
                  !manuallyEditedDetail(product, key, value)}
                style={blackFridayDetailStyle(
                  sourceFrame,
                  blackFridayDetail(sourceFrame, index),
                )}
                className={`${isMemoryDetail(key, value) ? "detail-memory" : ""} ${filledDetail(key, value, index) ? "detail-filled" : ""}`}
                onChange={changeProduct}
                draggable={
                  Boolean(onReorderDetails) &&
                  !((blueGroups?.[index]?.entries.length || 0) > 1)
                }
                onDragStart={
                  onReorderDetails
                    ? (event: {
                        stopPropagation: () => void;
                        dataTransfer: {
                          setData: (arg0: string, arg1: string) => void;
                        };
                      }) => {
                        event.stopPropagation();
                        event.dataTransfer.setData(
                          "application/x-brochure-detail",
                          `${product.code}:${allSpecs.findIndex(([sourceKey]) => sourceKey === key)}`,
                        );
                      }
                    : undefined
                }
                onDragOver={
                  onReorderDetails
                    ? (event) => {
                        if (
                          [...event.dataTransfer.types].includes(
                            "application/x-brochure-detail",
                          )
                        )
                          event.preventDefault();
                      }
                    : undefined
                }
                onDrop={
                  onReorderDetails
                    ? (event) => {
                        const source = event.dataTransfer.getData(
                          "application/x-brochure-detail",
                        );
                        if (source.startsWith(`${product.code}:`)) {
                          event.preventDefault();
                          event.stopPropagation();
                          onReorderDetails(
                            product,
                            Number(
                              source.slice(String(product.code).length + 1),
                            ),
                            allSpecs.findIndex(
                              ([sourceKey]) => sourceKey === key,
                            ),
                            allSpecs,
                          );
                        }
                      }
                    : undefined
                }
                onEdit={
                  onEditDetails
                    ? () => onEditDetails(product, String(key))
                    : undefined
                }
                onRemove={
                  changeProduct
                    ? () => {
                        const changes = blueGroups?.[index]
                          ? removeBlueReferenceDetailGroup(
                              product,
                              allSpecs,
                              blueGroups[index]!.entries.map(
                                ([sourceKey]) => sourceKey,
                              ),
                            )
                          : deleteDisplayedDetail(
                              product,
                              allSpecs,
                              allSpecs.findIndex(
                                ([sourceKey]) => sourceKey === key,
                              ),
                            );
                        changeProduct(changes);
                      }
                    : undefined
                }
                editText={importedSpecs ? String(value) : `${key}: ${value}`}
                autoSaveText
                onSaveText={
                  changeProduct &&
                  !((blueGroups?.[index]?.entries.length || 0) > 1)
                    ? (text) =>
                        changeProduct(
                          editDisplayedDetail(
                            product,
                            allSpecs,
                            allSpecs.findIndex(
                              ([sourceKey]) => sourceKey === key,
                            ),
                            text,
                          ),
                        )
                    : undefined
                }
              >
                {blackFridayDetail(sourceFrame, index) && !worksheet && !excelSpecs && !manuallyEditedDetail(product, key, value) ? (
                  <BlackFridayDetailContent
                    detail={blackFridayDetail(sourceFrame, index)!}
                    text={String(value)}
                  />
                ) : blueGroups?.[index] &&
                  (blueGroups[index]!.entries.length > 1 ||
                    sideDetails ||
                    !blueGroups[index]!.entries[0]?.[1]) ? (
                  <FittedDetailValue
                    text={blueGroups[index]!.text}
                    className={`detail-blue-reference ${isMemoryDetail(key, value) ? "detail-memory" : ""}`}
                    fitKey={detailPlacement}
                  />
                ) : (
                  <DetailContent
                    product={product}
                    label={key}
                    value={blueGroups?.[index]?.entries[0]?.[1] ?? value}
                    imported={importedSpecs}
                    manual={manuallyEditedDetail(product, key, value)}
                    layout={sideDetails ? "left" : "strip"}
                    reference={
                      blueReference ? "blue" : redReference ? "red" : "legacy"
                    }
                  />
                )}
              </ProductDetailBlock>
            )),
            warranty && warrantyInStrip ? (
              <ProductDetailBlock
                key={warrantyKey}
                product={product}
                detailKey={warrantyKey}
                onChange={changeProduct}
                onEdit={
                  onEditDetails
                    ? () => onEditDetails(product, selectedWarranty?.[0] || warrantyKey)
                    : undefined
                }
                onRemove={
                  changeProduct
                    ? () => changeProduct("hideWarranty", true)
                    : undefined
                }
                className="brochure-warranty"
                style={blackFridayDetailStyle(
                  sourceFrame,
                  blackFridayDetail(sourceFrame, 0, true),
                )}
                aria-label={`${warranty.count} ${warranty.unit.toLowerCase()} garancion`}
              >
                <FittedDetailValue
                  text={warranty.count}
                  className="detail-warranty-count"
                />
                <small>
                  <span className="brochure-warranty-unit">
                    <DetailText>{warranty.unit}</DetailText>
                  </span>
                  <span className="brochure-warranty-label"><DetailText>GARANCION</DetailText></span>
                </small>
              </ProductDetailBlock>
            ) : null,
          ].sort((a, b) =>
            product.autoSpecsDisabled
              ? detailRowOrder(a?.key) - detailRowOrder(b?.key)
              : 0,
          )}
          {hasSpecStrip && changeProduct && (
            <button
              type="button"
              className="cs-details-placement-handle"
              draggable
              data-export-hide="true"
              onDragStart={(event) => {
                event.stopPropagation();
                event.dataTransfer.setData(
                  "application/x-brochure-details-placement",
                  String(product.code),
                );
                event.currentTarget
                  .closest(".brochure-product")
                  ?.classList.add("cs-details-dragging");
              }}
              onDragEnd={(event) =>
                event.currentTarget
                  .closest(".brochure-product")
                  ?.classList.remove("cs-details-dragging")
              }
              aria-label={`Drag all details: ${product.name}`}
            >
              <EditorIcon name="drag" /> {t("Product details")}
            </button>
          )}
          {hasSpecStrip && onEditDetails && (
            <button
              type="button"
              className="cs-brochure-edit-specs"
              onClick={() => onEditDetails(product)}
              aria-label={`${t("Edit product details")}: ${product.name}`}
            >
              <span>{t("Edit details")}</span>
            </button>
          )}
          {hasSpecStrip && onLayoutRegion && (
            <LayoutHandles
              product={product}
              kind="specs"
              placement={contentPlacement.specs}
              onChange={onLayoutRegion}
              baseWidth={100}
            />
          )}
        </div>
      )}
      {renderProductArtwork && (
        <ProductArtworkLayer
          campaign={campaign}
          product={product}
          allowPhotoOverflow
          onEditPhoto={onEditImage ? artwork => onEditImage(product, artwork.id) : undefined}
          imageRef={imageRef}
          photoAreaRef={wrapRef}
          onChange={changeProduct}
          editable={Boolean(changeProduct)}
          photoRelativeOnly={sharedBlackFridayArtwork}
        />
      )}
      {changeProduct &&
        ["left", "right", "bottom"].map((target) => (
          <div
            key={target}
            className={`cs-details-drop-zone ${target}`}
            data-export-hide="true"
            onDragOver={(event) => {
              if (
                [...event.dataTransfer.types].includes(
                  "application/x-brochure-details-placement",
                )
              ) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
            onDrop={(event) => {
              if (
                event.dataTransfer.getData(
                  "application/x-brochure-details-placement",
                ) !== String(product.code)
              )
                return;
              event.preventDefault();
              event.stopPropagation();
              changeProduct("detailPlacement", target);
              event.currentTarget
                .closest(".brochure-product")
                ?.classList.remove("cs-details-dragging");
            }}
          >
            {t(
              target === "left"
                ? "Left of image"
                : target === "right"
                  ? "Right of image"
                  : "Below image",
            )}
          </div>
        ))}
      {onResizeCard && (
        <button
          type="button"
          className="cs-card-resize-handle"
          title={t("Drag to resize product block")}
          aria-label={`${t("Resize product block")}: ${product.name}`}
          onPointerDown={beginCardGesture}
          onPointerMove={moveCardGesture}
          onPointerUp={endCardGesture}
          onPointerCancel={(event) => endCardGesture(event, true)}
          onLostPointerCapture={(event) => endCardGesture(event, true)}
        >
          ↘
        </button>
      )}
      {onResizeCard && (
        <span className="cs-card-size-label">
          {size.width} × {size.height}
        </span>
      )}
    </article>
  );
}

function LastPageWithStores({
  campaign,
  page,
  settings = defaultStores,
  onStoresFooterChange,
  onStoresFooterHide,
  onHideStore,
  onStoreChange,
  onContactChange,
  children,
}: BrochurePageProps & { page?: BrochurePage; children: React.ReactNode }) {
  const brandFilterId = `page-brand-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const lastProductIndex = splitPages(campaign).at(-1)?.index ?? -1;
  const nativeContent = blackFridayStoresContent(campaign, page);
  const content = React.isValidElement<{ campaign: Campaign }>(children)
    ? React.cloneElement(children, { campaign: nativeContent.campaign })
    : children;
  if (!hasCompactStoresFooter(campaign, page?.index ?? -1, lastProductIndex))
    return content;
  const kind = page ? "product" : "cover";
  const color = pageBackgroundContrastColor(campaign, kind, page);
  const readability = pageBackgroundReadability(campaign, kind, page);
  const light = readability.light;
  const fill =
    pageBackgroundFill(campaign, kind, page) || (light ? "#f1f2f4" : "#1c4075");
  const scale = nativeContent.reserved && compactStoresFooterHeight(campaign) <= 14 ? 1 : compactStoresFooterScale(campaign);
  const blackFriday = isBlackFridayBrochure(campaign);
  return (
    <section
      className={`brochure-page brochure-last-page-shell has-background-readability ${readability.needsSurface ? "needs-contrast-surfaces" : ""} ${light ? "light" : "blue"}`}
      data-brand-logo-mode={brandLogoRenderMode(campaign)}
      data-smart-appearance={
        hasPageAppearance(campaign, kind, page) ? "true" : undefined
      }
      style={{
        ...brochureFormatStyle(campaign),
        ...backgroundReadabilityStyle(readability, color),
        ...pageAppearanceStyle(campaign, kind, page, brandFilterId),
        ...(blackFriday ? { "--brochure-disclaimer-surface": "transparent" } : {}),
        background: fill,
      }}
    >
      <PageAppearanceFilters
        campaign={campaign}
        kind={kind}
        page={page}
        id={brandFilterId}
      />
      <div
        className="brochure-last-page-scaled"
        style={{ left: `${(1 - scale) * 50}%`, transform: `scale(${scale})` }}
      >
        {content}
      </div>
      <CompactStoresFooter
        campaign={campaign}
        settings={settings}
        sources={{
          neptun: logoForBackground(
            campaign,
            "footer",
            "#ffffff",
            campaign.brandAssets?.neptun ||
              (campaign.neptunLogoOption === "framed"
                ? "/api/assets/legacy/assets/neptun-logo-framed.png"
                : blackFriday ? "/brochure-presets/black-friday/artwork/footer-neptun.svg" : "/api/assets/legacy/assets/neptun-cover-logo.png"),
            true,
          ),
          balfin: campaign.brandAssets?.balfin || (blackFriday ? "/brochure-presets/october/balfin-white.svg" : brochureAssetSource(campaign, "balfin", true)),
          service: campaign.brandAssets?.service || (blackFriday ? "/brochure-presets/october/service-white.svg" : brochureAssetSource(campaign, "service", true)),
        }}
        onChange={onStoresFooterChange}
        onHide={onStoresFooterHide}
        onHideStore={onHideStore}
        onStoreChange={onStoreChange}
        onContactChange={onContactChange}
      />
    </section>
  );
}

export function CoverPage(props: BrochurePageProps) {
  props = {
    ...props,
    campaign: campaignForPageAppearance(
      withoutInheritedMonthlyDates(brochureColorVariantCampaign(props.campaign)),
      "cover",
    ),
  };
  return (
    <BrochureFormatFrame campaign={props.campaign} kind="cover">
      <LastPageWithStores {...props}>
        {isBlackFridayBrochure(props.campaign) ? (
          <BlackFridayPageContent {...props} />
        ) : (
          <CoverPageContent {...props} />
        )}
      </LastPageWithStores>
    </BrochureFormatFrame>
  );
}

function BlackFridayPageContent(
  props: BrochurePageProps & { page?: BrochurePage; closing?: boolean },
) {
  const { campaign, page, closing } = props;
  const products = closing ? [] : page?.products || coverProducts(campaign);
  const sharedDefaults = campaign.sharedProductDefaults === true;
  const frames = blackFridayFrames(
    page ? page.index + 2 : 1,
    products,
    campaign,
    page?.layout,
  );
  const kind = closing ? "stores" : page ? "product" : "cover";
  const color = pageBackgroundContrastColor(campaign, kind, page);
  const light = pageBackgroundReadability(campaign, kind, page).light;
  return (
    <BlackFridayPage
      campaign={campaign}
      page={page}
      products={products}
      closing={closing}
      onArtworkChange={props.onArtworkChange}
      onArtworkRemove={props.onArtworkRemove}
      onProductChange={props.onProductChange}
      onCampaignAssetChange={props.onCampaignAssetChange}
      renderProductBanner={(artwork, change) => <ProductBannerArtwork artwork={artwork} campaign={campaign} onChange={change} />}
      renderProduct={(product, index) => (
        <ProductCard
          {...props}
          campaign={campaign}
          product={{
            ...product,
            ...(!sharedDefaults && !product.excelSource?.preserveWorksheet && product.brandLogo === undefined && frames[index]?.brandImage
              ? { brandLogo: frames[index]!.brandImage }
              : {}),
            ...(product.brochureImagePlacement || (sharedDefaults && !frames[index]?.photo)
              ? {}
              : { brochureImagePlacement: { x: 50, y: 50, scale: 1 } }),
          }}
          sourceFrame={isBlackCollectionBrochure(campaign) ? undefined : frames[index]}
          priceLogo={priceLogoSource(campaign)}
          installments={installmentCount(campaign)}
          layout={page?.layout || "grid6portrait"}
          gridIndex={index}
          interior={Boolean(page)}
          light={light}
          pageColor={color}
          appearanceTextColor={
            pageAppearanceFor(campaign, kind, page).textColor
          }
        />
      )}
    />
  );
}

function CoverPageContent({
  campaign,
  onEditImage,
  onEditDetails,
  onEditPrice,
  onEditSavings,
  onEditScreen,
  onDropImage,
  onMove,
  onRemoveProduct,
  onPlaceImage,
  onLayoutRegion,
  onReorderDetails,
  onProductChange,
  onArtworkChange,
  onArtworkRemove,
  onCampaignAssetChange,
  onReplaceCoverLogo,
  onChooseCoverLogo,
  onReplaceCoverPhoto,
  onCoverImageChange,
  onReplaceCoverArtwork,
  onCoverTextChange,
  onFooterTextChange,
  onCoverElementChange,
  onCoverElementHide,
  onProductDragStart,
  onProductDragEnd,
  onProductDragOver,
  onProductDrop,
  draggingCode,
  dropCode,
}: BrochurePageProps) {
  const pageRef = React.useRef<HTMLElement>(null);
  const brandFilterId = `page-brand-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const chooseImage = useImagePicker();
  campaign = repairAutomaticCollectionCoverLayout(campaign);
  const products = coverProducts(campaign);
  const productPlacements = coverProductPlacements(campaign, products.length);
  const firstProductTop = Math.min(...productPlacements.map(({ y }) => y));
  const fitCoverCards = campaign.brochureWorkflowVersion === 1;
  const coverFrames = products.map((product, index) => {
    const manual = campaign.coverElementPlacements?.[`product-${product.code}`];
    const placement = fitCoverBelowBanners(
      productPlacements[index]!,
      campaign,
      "cover",
      firstProductTop,
    );
    const density = fitCoverCards
      ? coverProductDensity(campaign, index, products.length, { ...placement, ...manual })
      : manual ? 1 : coverProductDensity(campaign, index, products.length);
    return { manual, placement, density };
  });
  const drilonin = Boolean(driloninDesign(campaign));
  const monthly = campaign.brochureReferenceDesign === "drilonin-shtator";
  const coverArtworks = campaign.pageArtworks?.cover;
  const backgroundLayer = coverBackgroundLayer(campaign);
  const coverArtworkCampaign = drilonin && coverArtworks
    ? { ...campaign, pageArtworks: { ...campaign.pageArtworks, cover: coverArtworks.map(driloninCoverArtwork) } }
    : campaign;
  const appleOnly = drilonin && products.length > 1 && allAppleProducts(products);
  const coverArtwork = monthlyCoverArtwork(campaign);
  const replacementIndex =
    coverArtwork?.image && !coverArtwork.hidden && (coverArtwork.opacity ?? 1) > 0
      ? Math.max(
          0,
          products.findIndex((product, index) =>
            isFeaturedCoverProduct(campaign, product.code, index, products.length),
          ),
        )
      : -1;
  const ribbonGradientId = `cover-ribbon-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const october = isOctoberBrochure(campaign);
  const defaultRibbon = !campaign.coverElementPlacements?.["campaign-ribbon"];
  const ribbonColors = coverRibbonColors(campaign);
  const defaultPhoto =
    defaultRibbon && !campaign.coverElementPlacements?.["campaign-photo"];
  const classicCover =
    !october &&
    campaign.brochureFooter?.style === "reference" &&
    products.length > 0 &&
    products.some((product, index) =>
      isFeaturedCoverProduct(campaign, product.code, index, products.length),
    );
  const backgroundColor =
    pageBackgroundContrastColor(campaign, "cover") || "#1c4075";
  const backgroundImage = pageBackgroundImage(campaign, "cover");
  const backgroundFill =
    (backgroundImage
      ? pageBackgroundColor(campaign, "cover")
      : pageBackgroundFill(campaign, "cover")) || "#1c4075";
  const coverLogo = logoForBackground(
    campaign,
    "cover",
    backgroundColor,
    campaign.coverLogoSource ||
      (campaign.neptunLogoOption === "framed" && !campaign.brandAssets?.neptun
        ? "/api/assets/legacy/assets/neptun-logo-framed.png"
        : ""),
  );
  const builtinLogo = builtinCoverLogo(campaign, coverLogo);
  const separateBrandTagline =
    october || campaign.coverBandVariant === "hajde" || Boolean(builtinLogo);
  const logoDefaultPlacement = october
    ? { x: 31.85, y: 3.26, width: 35.57, height: 6.085 }
    : campaign.coverBandVariant === "hajde"
      ? { x: 30, y: 2, width: 40, height: 8 }
      : undefined;
  const builtinTaglinePlacement = builtinLogo
    ? neptunCoverTaglinePlacement(
        {
          ...coverElementPlacement(campaign, "logo"),
          ...logoDefaultPlacement,
          ...campaign.coverElementPlacements?.logo,
        },
        builtinLogo,
      )
    : undefined;
  const priceLogo = priceLogoSource(campaign);
  const template =
    campaign.coverTemplate === "photo"
      ? "photo"
      : campaign.coverTemplate === "blueRibbon" ||
          COVER_TEMPLATES.some((item) => item.id === campaign.coverTemplate)
        ? campaign.coverTemplate
        : "blueClean";
  const coverArt =
    campaign.coverImage ||
    (template === "photo"
      ? "/api/assets/legacy/assets/default-cover-hero.png"
      : "");
  const referenceCoverGradient =
    october &&
    !backgroundImage &&
    ((campaign.coverBackgroundGradient?.from === "#144c83" &&
      campaign.coverBackgroundGradient?.to === "#70acdc") ||
      (campaign.coverBackgroundGradient?.from === "#234173" &&
        campaign.coverBackgroundGradient?.to === "#86b3de"));
  const readability = referenceCoverGradient
    ? backgroundReadability({ kind: "solid", color: "#144c83" })
    : coverArt && !backgroundImage
      ? backgroundReadability({
          kind: "image",
          color: backgroundColor,
          image: coverArt,
        })
      : pageBackgroundReadability(campaign, "cover");
  const dark = !readability.light;
  const adaptiveCoverLogo =
    hasPageAppearance(campaign, "cover") &&
    !dark &&
    (!coverLogo ||
      builtinLogo ||
      /\/(?:brochure-presets\/october\/neptun-cover\.svg|branding\/neptun-logo\.png|api\/assets\/app\/logo)(?:[?#]|$)/.test(
        coverLogo,
      ))
      ? OCTOBER_ASSETS.neptun
      : undefined;
  const smartHajde =
    hasPageAppearance(campaign, "cover") && !dark
      ? OCTOBER_ASSETS.hajde
      : OCTOBER_ASSETS.hajdeWhite;
  const headline =
    campaign.coverHeadline == null ? campaign.name : campaign.coverHeadline;
  const tagline = campaign.tagline ?? "";
  const headlineSize = Math.max(
    3.7,
    6.8 - Math.max(0, headline.length - 21) * 0.09,
  );
  const taglineSize = Math.max(
    2.15,
    3.0 - Math.max(0, tagline.length - 33) * 0.035,
  );
  return (
    <section
      ref={pageRef}
      className={`brochure-page brochure-cover cover-editable-elements ${classicCover ? "classic-reference-cover" : ""} ${october ? "brochure-october" : ""} ${campaign.brochureFooter?.style === "reference" ? "reference-ready-preset" : ""} ${campaign.showCoverBand === true ? "cover-with-uuu" : ""} ${campaign.coverBandVariant ? `cover-branding-${campaign.coverBandVariant}` : ""} has-background-readability ${readability.needsSurface ? "needs-contrast-surfaces" : ""} ${dark ? "blue" : "light"} cover-template-${template} ${coverArt ? "has-cover-art" : ""} ${backgroundColor ? "has-custom-background" : ""}`}
      data-drilonin-design={
        drilonin ? campaign.brochureReferenceDesign : undefined
      }
      data-brand-logo-mode={brandLogoRenderMode(campaign)}
      data-smart-appearance={
        hasPageAppearance(campaign, "cover") ? "true" : undefined
      }
      style={{
        ...brochureFormatStyle(campaign),
        ...backgroundReadabilityStyle(readability, backgroundColor),
        ...pageAppearanceStyle(campaign, "cover", undefined, brandFilterId),
        ...(backgroundFill ? { background: backgroundFill } : {}),
      }}
    >
      <BlueReferenceRowCopyAlignment pageRef={pageRef} />
      <PageAppearanceFilters
        campaign={campaign}
        kind="cover"
        id={brandFilterId}
      />
      {backgroundImage && (
        <img
          className="brochure-page-background-image"
          src={backgroundImage}
          alt=""
          aria-hidden="true"
        />
      )}
      <CoverBackgroundArtwork campaign={campaign} />
      {october ? (
        <CoverElement
          campaign={campaign}
          kind="campaign-photo"
          defaultPlacement={{ x: 0, y: 0, width: 100, height: 56.32 }}
          className={`october-cover-photo ${defaultPhoto ? "october-cover-photo-default" : ""}`}
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
          onReplaceFile={onReplaceCoverPhoto}
          onChooseImage={
            chooseImage && onCoverImageChange
              ? () =>
                  chooseImage({
                    source: coverArt,
                    kind: "image",
                    title: t("Manage image"),
                    onSelect: onCoverImageChange,
                  })
              : undefined
          }
        >
          {coverArt ? (
            <img src={coverArt} alt={t("Cover photograph")} draggable={false} />
          ) : onReplaceCoverPhoto ? (
            <button
              type="button"
              className="october-cover-upload"
              onClick={() =>
                document.getElementById("october-cover-upload")?.click()
              }
            >
              <EditorIcon name="image" />
              {t("Upload your cover photograph")}
            </button>
          ) : null}
          {onReplaceCoverPhoto && (
            <input
              id="october-cover-upload"
              hidden
              data-export-hide="true"
              type="file"
              accept="image/*"
              aria-label={t("Upload your cover photograph")}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) onReplaceCoverPhoto(file);
              }}
            />
          )}
        </CoverElement>
      ) : (
        coverArt && (
          <div
            className="cover-campaign-art"
            style={{
              backgroundImage: `linear-gradient(180deg,rgba(9,36,72,.20),rgba(9,36,72,.07) 62%,rgba(9,36,72,.35)),url(${coverArt})`,
            }}
            aria-hidden="true"
          />
        )
      )}
      {october && (
        <>
          <CoverElement
            campaign={campaign}
            kind="campaign-ribbon"
            defaultPlacement={{ x: 0, y: 42.05, width: 100, height: 13.33 }}
            className="october-cover-ribbon"
            onChange={onCoverElementChange}
            onHide={onCoverElementHide}
          >
            <svg
              viewBox="0 0 1080 190"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id={ribbonGradientId}
                  x1="35%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop stopColor={ribbonColors.from} />
                  <stop offset="1" stopColor={ribbonColors.to} />
                </linearGradient>
              </defs>
              <path
                d="M0 70L1080 0V130L0 190Z"
                fill={`url(#${ribbonGradientId})`}
              />
            </svg>
          </CoverElement>
          {(!backgroundLayer?.image || backgroundLayer.hidden || backgroundLayer.opacity === 0) && (
            <div
              className={`october-cover-body ${defaultRibbon ? "october-cover-body-default" : ""}`}
              style={{ background: backgroundFill }}
            />
          )}
        </>
      )}
      <PageArtwork
        campaign={coverArtworkCampaign}
        pageKey="cover"
        onChange={onArtworkChange}
        onRemove={onArtworkRemove}
        renderProductBanner={(artwork, change) => <ProductBannerArtwork artwork={artwork} campaign={campaign} onChange={change} />}
      />
      {monthly && (
        <CoverElement
          campaign={campaign}
          kind="payment-divider"
          label={t("Cover payment divider")}
          defaultPlacement={{ x: 2.6, y: 94.7, width: 94.8, height: 1.2 }}
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
        >
          <span className="cover-payment-dotted-line" />
        </CoverElement>
      )}
      {appleOnly && (
        <ApplePageBranding
          campaign={campaign}
          products={products}
          pageKey="cover"
          onChange={onCampaignAssetChange}
        />
      )}
      <div className="cover-photo" aria-hidden="true" />
      {campaign.showCoverGradient === true && (
        <CoverElement
          campaign={campaign}
          kind="gradient"
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
          style={{
            background: coverGradientFill(campaign),
            opacity: campaign.coverOverlayGradient?.opacity ?? 0.85,
          }}
        />
      )}
      {campaign.showCoverLogo !== false && (
        <CoverElement
          campaign={campaign}
          kind="logo"
          defaultPlacement={logoDefaultPlacement}
          onReplaceFile={onReplaceCoverLogo}
          onChooseImage={onChooseCoverLogo}
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
        >
          {adaptiveCoverLogo ? (
            <img
              className="smart-neptun-cover-logo"
              data-custom-brand-color={
                pageAppearanceFor(campaign, "cover").brandColor
                  ? "true"
                  : undefined
              }
              src={adaptiveCoverLogo}
              alt="NEPTUN"
              draggable={false}
            />
          ) : builtinLogo ? (
            <NeptunCoverLogo source={coverLogo} variant={builtinLogo} />
          ) : coverLogo ? (
            (campaign.coverLogoStyle === "framed" &&
              coverLogo === campaign.coverLogoSource) ||
            coverLogo === "/api/assets/legacy/assets/neptun-logo-framed.png" ? (
              <div className="brochure-framed-logo">
                <img src={coverLogo} alt="NEPTUN" draggable={false} />
              </div>
            ) : (
              <img src={coverLogo} alt="NEPTUN" draggable={false} />
            )
          ) : (
            <Mark campaign={campaign} showTagline={!separateBrandTagline} />
          )}
        </CoverElement>
      )}
      {separateBrandTagline && campaign.showCoverLogo !== false && (
        <CoverElement
          campaign={campaign}
          kind="brand-tagline"
          defaultPlacement={
            builtinTaglinePlacement ||
            (october
              ? { x: 46.63, y: 9.95, width: 22.1, height: 1.9 }
              : { x: 46, y: 9.2, width: 24, height: 1.6 })
          }
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
        >
          <span
            {...inlineText(
              campaign.coverBrandTagline ?? "Jeto më mirë, çdo ditë.",
              t("Brand tagline"),
              onCoverTextChange
                ? (value) => onCoverTextChange("coverBrandTagline", value)
                : undefined,
            )}
          >
            {campaign.coverBrandTagline ?? "Jeto më mirë, çdo ditë."}
          </span>
        </CoverElement>
      )}
      {campaign.showCoverHeadline !== false && headline && (
        <CoverElement
          campaign={campaign}
          kind="headline"
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
        >
          {headline.trim().toLocaleLowerCase() !==
            campaign.type?.trim().toLocaleLowerCase() && (
            <span
              style={{ color: coverTextColor(campaign, "coverTypeColor") }}
              {...inlineText(
                campaign.type || "",
                t("Campaign type"),
                onCoverTextChange
                  ? (value) => onCoverTextChange("type", value)
                  : undefined,
              )}
            >
              {campaign.type}
            </span>
          )}
          <h1
            {...inlineText(
              headline,
              t("Cover headline"),
              onCoverTextChange
                ? (value) => onCoverTextChange("coverHeadline", value)
                : undefined,
            )}
            style={{
              fontSize: `calc(${headlineSize}cqw * var(--cover-text-scale, 1))`,
              color: coverTextColor(campaign, "coverHeadlineColor"),
            }}
          >
            {headline}
          </h1>
        </CoverElement>
      )}
      {campaign.showCoverBand === true && (
        <CoverElement
          campaign={campaign}
          kind="band"
          onChooseImage={
            chooseImage && onCampaignAssetChange
              ? () =>
                  chooseImage({
                    source:
                      campaign.campaignAssets?.["cover-band"]?.image ||
                      (october
                        ? OCTOBER_ASSETS.uuu
                        : brochureAssetSource(campaign, "coverBand")),
                    kind: "image",
                    title: t("Manage image"),
                    onSelect: (image) =>
                      onCampaignAssetChange("cover-band", { image }),
                  })
              : undefined
          }
          onReplaceFile={
            onReplaceCoverArtwork
              ? (file) => onReplaceCoverArtwork("cover-band", file)
              : undefined
          }
          defaultPlacement={
            october
              ? { x: -10.23, y: 37, width: 59.36, height: 24.99 }
              : undefined
          }
          className={
            october && !campaign.campaignAssets?.["cover-band"]?.image
              ? `october-native-band ${defaultRibbon && !campaign.coverElementPlacements?.band ? "october-default-band" : ""}`
              : !campaign.coverElementPlacements?.band &&
                  brochureAssetSource(campaign, "coverBand") ===
                    "/api/assets/legacy/assets/uuu-hajde-band.png"
                ? "cover-band-default-artwork"
                : ""
          }
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
        >
          <img
            src={
              campaign.campaignAssets?.["cover-band"]?.image ||
              (october
                ? OCTOBER_ASSETS.uuu
                : brochureAssetSource(campaign, "coverBand"))
            }
            alt="UUU / hajde!"
            draggable={false}
          />
        </CoverElement>
      )}
      {((october && campaign.showCoverBand === true) ||
        campaign.coverBandVariant === "hajde" ||
        campaign.coverBandVariant === "online") && (
        <CoverElement
          campaign={campaign}
          kind="october-hajde"
          onChooseImage={
            chooseImage && onCampaignAssetChange
              ? () =>
                  chooseImage({
                    source:
                      campaign.campaignAssets?.["cover-hajde"]?.image ||
                      smartHajde,
                    kind: "image",
                    title: t("Manage image"),
                    onSelect: (image) =>
                      onCampaignAssetChange("cover-hajde", { image }),
                  })
              : undefined
          }
          onReplaceFile={
            onReplaceCoverArtwork
              ? (file) => onReplaceCoverArtwork("cover-hajde", file)
              : undefined
          }
          defaultPlacement={
            campaign.coverBandVariant === "hajde"
              ? collectionCoverHeaderPlacement("hajde")
              : campaign.coverBandVariant === "online"
                ? { x: 7, y: 48, width: 27, height: 6 }
                : { x: 12.31, y: 48.24, width: 21.15, height: 4.64 }
          }
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
        >
          <img
            src={campaign.campaignAssets?.["cover-hajde"]?.image || smartHajde}
            alt="hajde!"
            draggable={false}
          />
        </CoverElement>
      )}
      {coverMessageVisible(campaign) && tagline && (
        <CoverElement
          campaign={campaign}
          kind="message"
          defaultPlacement={
            campaign.coverBandVariant === "hajde"
              ? collectionCoverHeaderPlacement("message")
              : campaign.coverBandVariant === "online"
                ? { x: 39, y: 48, width: 57, height: 6 }
                : october
                  ? { x: 46.35, y: 45.51, width: 43.61, height: 5.9 }
                  : undefined
          }
          className={
            campaign.showCoverBand === true &&
            !campaign.coverElementPlacements?.message
              ? "cover-band-default-message"
              : ""
          }
          onChange={onCoverElementChange}
          onHide={onCoverElementHide}
        >
          <p
            {...inlineText(
              tagline,
              t("Campaign message"),
              onCoverTextChange
                ? (value) => onCoverTextChange("tagline", value)
                : undefined,
            )}
            style={{
              fontSize: `calc(${taglineSize}cqw * var(--cover-text-scale, 1))`,
              color: coverTextColor(campaign, "coverMessageColor"),
            }}
          >
            {campaign.coverBandVariant === "online" &&
            tagline === "Blej ONLINE" ? (
              <>
                Blej <em className="cover-online-word">ONLINE</em>
              </>
            ) : (
              tagline
            )}
          </p>
        </CoverElement>
      )}
      <div className="cover-content">
        <div
          className={`cover-feature-products free-cover-products ${products.length === 1 ? "single" : products.length === 3 ? "triple" : ""}`}
        >
          {products.map((product: Product, productIndex: number) => (
            <CoverElement
              key={product.code}
              campaign={campaign}
              kind={`product-${product.code}`}
              className={`cover-product-frame ${fitCoverCards ? "cover-product-fit" : ""} ${isFeaturedCoverProduct(campaign, product.code, productIndex, products.length) ? "cover-featured-product" : ""} ${!october && campaign.showCoverBand !== true && !coverFrames[productIndex]!.manual && (!product.brochureImagePlacement || product.brochureImagePlacement.fittedFrame) && productPlacements[productIndex]!.width >= 88 ? "cover-product-wide-default" : ""}`}
              defaultPlacement={coverFrames[productIndex]!.placement}
              style={
                {
                  "--cover-card-scale": coverFrames[productIndex]!.density,
                } as React.CSSProperties
              }
              onChange={onCoverElementChange}
            >
              <ProductCard
                key={product.code}
                campaign={campaign}
                product={product}
                appleBranding={
                  drilonin && isAppleProduct(product)
                    ? appleOnly ? "page" : "offer"
                    : undefined
                }
                onCampaignAssetChange={onCampaignAssetChange}
                photoReplaced={productIndex === replacementIndex}
                hero={isFeaturedCoverProduct(
                  campaign,
                  product.code,
                  productIndex,
                  products.length,
                )}
                light={!dark}
                pageColor={backgroundColor}
                appearanceTextColor={
                  pageAppearanceFor(campaign, "cover").textColor
                }
                priceLogo={priceLogo}
                installments={installmentCount(campaign)}
                onEditImage={onEditImage}
                onEditDetails={onEditDetails}
                onEditPrice={onEditPrice}
                onEditSavings={onEditSavings}
                onEditScreen={onEditScreen}
                onDropImage={onDropImage}
                onMove={onMove}
                onRemoveProduct={onRemoveProduct}
                onPlaceImage={onPlaceImage}
                onLayoutRegion={onLayoutRegion}
                onReorderDetails={onReorderDetails}
                onProductChange={onProductChange}
                onProductDragStart={onProductDragStart}
                onProductDragEnd={onProductDragEnd}
                onProductDragOver={onProductDragOver}
                onProductDrop={onProductDrop}
                draggingCode={draggingCode}
                dropCode={dropCode}
              />
            </CoverElement>
          ))}
          {products.length === 0 && (
            <p className="cover-no-products">
              Shto produkte për të parë ofertat në kopertinë.
            </p>
          )}
        </div>
      </div>
      {october &&
        campaign.brochureFooter?.showAwards !== false &&
        (campaign.brochureFooter?.visible === false ||
          campaign.brochureFooter?.style === "reference") && (
          <CoverElement
            campaign={campaign}
            kind="october-awards"
            defaultPlacement={{ x: 79.1, y: 92.68, width: 17.08, height: 6.74 }}
            onChange={
              campaign.coverElementPlacements?.["october-awards"]?.hidden
                ? onCoverElementChange
                : undefined
            }
          >
            <AwardBadges campaign={campaign} onChange={onCampaignAssetChange} />
          </CoverElement>
        )}
      <BrochureFooter
        campaign={campaign}
        onChange={onCampaignAssetChange}
        onPlacementChange={onCoverElementChange}
        onTextChange={onFooterTextChange}
      />
    </section>
  );
}

export function ProductPage(props: ProductPageProps) {
  const products = brochureColorVariantProducts(props.page.products);
  // Ignore stale spans from larger grids when rendering six offers. Retain
  // the underlying product references for page edits and history.
  const six = props.campaign.brochureWorkflowVersion === 1 && products.length === 6;
  props = {
    ...props,
    campaign: campaignForPageAppearance(
      withoutInheritedMonthlyDates(brochureColorVariantCampaign(props.campaign)),
      "product",
      props.page,
    ),
    page: {
      ...props.page,
      layout: six ? "grid6portrait" : props.page.layout,
      products: six ? products.map((product) =>
        product.brochureCardSize || (product.bundleProducts?.length ?? 0) >= 3
          ? { ...product, brochureCardSize: { width: 1, height: 1 } }
          : product,
      ) : products,
    },
  };
  return (
    <BrochureFormatFrame
      campaign={props.campaign}
      page={props.page}
      kind="product"
    >
      <LastPageWithStores {...props}>
        {isBlackFridayBrochure(props.campaign) ? (
          <BlackFridayPageContent {...props} page={props.page} />
        ) : (
          <ProductPageContent {...props} />
        )}
      </LastPageWithStores>
    </BrochureFormatFrame>
  );
}

function ProductPageContent({
  campaign,
  page,
  onEditImage,
  onEditDetails,
  onEditPrice,
  onEditSavings,
  onEditScreen,
  onDropImage,
  onMove,
  onRemoveProduct,
  onPlaceImage,
  onResizeCard,
  onLayoutRegion,
  onReorderDetails,
  onProductChange,
  onArtworkChange,
  onArtworkRemove,
  onCampaignAssetChange,
  onPageDecorationChange,
  onProductDragStart,
  onProductDragEnd,
  onProductDragOver,
  onProductDrop,
  draggingCode,
  dropCode,
}: ProductPageProps) {
  const rotate = useBrochureRotation("page");
  const pageRef = React.useRef<HTMLElement>(null);
  const brandFilterId = `page-brand-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const october = isOctoberBrochure(campaign);
  const bluePage =
    page.products.length > 0 &&
    page.products.every((product) => usesBlueReferencePrice(product, campaign));
  const backgroundColor = pageBackgroundContrastColor(
    campaign,
    "product",
    page,
  );
  const backgroundImage = pageBackgroundImage(campaign, "product", page);
  const backgroundFill = backgroundImage
    ? pageBackgroundColor(campaign, "product", page)
    : pageBackgroundFill(campaign, "product", page);
  const readability = pageBackgroundReadability(campaign, "product", page);
  const light = readability.light;
  const priceLogo = priceLogoSource(campaign);
  const pageConfig = campaign.pages?.[page.index];
  const reference = driloninDesign(campaign);
  const referencePage = reference?.pages[templatePageIndex(campaign, page.index)];
  const pageKey = `product-${page.index}`;
  const appleOnly = page.products.length > 1 && allAppleProducts(page.products);
  const showApplePageMark = Boolean(reference) && appleOnly;
  const referenceArtworks = reference
    ? driloninProductArtworks(campaign, pageKey, showApplePageMark)
    : undefined;
  const customAppleMark = referenceArtworks?.find(isDriloninAppleArtwork);
  const artworkCampaign = referenceArtworks
    ? { ...campaign, pageArtworks: { ...campaign.pageArtworks, [pageKey]: referenceArtworks } }
    : campaign;
  const headerBottom = Math.max(
    0,
    ...(referenceArtworks ?? [])
      .filter((layer) => layer.id.startsWith("drilonin-") && !layer.hidden && layer.opacity !== 0 && layer.y < 6)
      .map((layer) => layer.y + (layer.height ?? 0)),
  );
  const grid = productDesignFor(campaign).grid;
  const useReferenceRowGap = page.fitProductRows &&
    page.spacing?.vertical === undefined &&
    (grid.mode === "automatic" ||
      grid.vertical === (campaign.brochureReferenceDesign === "drilonin-shtator" ? 1.5 : 2));
  const bannerOffer =
    page.layout === "banner10" &&
    !page.products.some((product) => product.brochureCardSize);
  const productRows = occupiedProductRows(page.products, page.layout);
  const useDefaultReferenceGap =
    useReferenceRowGap || (page.fitProductRows && grid.vertical === 3.2);
  const twoRowGap = productRows === 2 && !bannerOffer &&
    page.layout !== "tv8" && page.layout !== "balanced8" &&
    page.spacing?.vertical === undefined && (useDefaultReferenceGap || grid.mode === "automatic");
  const gridColumns = ["grid6portrait", "grid6", "grid9", "grid12", "duo4", "duo", "grid4"].includes(page.layout)
    ? layoutGrid(page.layout).columns
    : 0;
  const hasSpanningCard = page.products.some((product) =>
    (product.brochureCardSize?.width ?? 1) > 1 ||
    (product.brochureCardSize?.height ?? 1) > 1 ||
    isLargeBundleOffer(product),
  );
  const tail = gridColumns && !hasSpanningCard ? page.products.length % gridColumns : 0;
  const stackedPair = page.products.length === 2 && !pageConfig?.layout;
  const centeredGrid =
    campaign.centerSingleProductRows === true && !stackedPair
      ? centeredProductRows(page.products, page.layout, bannerOffer)
      : undefined;
  const categoryTitle =
    typeof pageConfig?.title === "string"
      ? pageConfig.title
      : page.title && !/^(?:page|faqja)\s+\d+$/i.test(page.title.trim())
        ? page.title
        : undefined;
  const footerConfig = {
    ...campaign.pageDecorationDefaults,
    ...(isFeaturedProductCollection(campaign) && pageConfig?.showFooter === true
      ? { showFooterLogo: true, showFooterLine: true }
      : {}),
    ...pageConfig,
  };
  const hasPageDecorations = !reference && (october || bluePage);
  const headerAsset = allAppleProducts(page.products) ? "apple-reseller" : "category-header";
  const hasDecoratedHeader = hasPageDecorations && (
    (footerConfig.showHeader !== false &&
      !campaign.campaignAssets?.[`${pageKey}-${headerAsset}`]?.hidden) ||
    (footerConfig.showOnlineLogo !== false &&
      !campaign.campaignAssets?.[`${pageKey}-online`]?.hidden)
  );
  const hasAppleHeader = showApplePageMark && (customAppleMark
    ? !customAppleMark.hidden && customAppleMark.opacity !== 0
    : !campaign.campaignAssets?.[`${pageKey}-apple-reseller`]?.hidden);
  const verticalInset = PRODUCT_PAGE_SIDE_INSET * CANONICAL_BROCHURE_RATIO;
  const productTop = Math.max(
    verticalInset,
    headerBottom ? headerBottom + 1.2 : 0,
    hasAppleHeader ? 10 : 0,
    hasDecoratedHeader ? 11.5 : 0,
  );
  const productBottom = !page.showFooter
    ? verticalInset
    : reference
      ? Math.max(6.2, referencePage?.bottom ?? 0)
      : hasPageDecorations ? 8.7 : 6.5;
  return (
    <section
      ref={pageRef}
      className={`brochure-page brochure-interior ${october ? "brochure-october" : ""} ${campaign.brochureFooter?.style === "reference" ? "reference-ready-preset" : ""} has-background-readability ${readability.needsSurface ? "needs-contrast-surfaces" : ""} ${light ? "light" : "blue"} ${page.showFooter ? "with-footer" : ""} layout-${page.layout} count-${page.products.length} ${page.products.some((item) => item.brochureCardSize) ? "custom-card-layout" : ""}`}
      data-brand-logo-mode={brandLogoRenderMode(campaign)}
      data-drilonin-design={
        reference ? campaign.brochureReferenceDesign : undefined
      }
      data-fit-last-row={tail && !centeredGrid ? `${gridColumns}-${tail}` : undefined}
      data-blue-reference-page={bluePage ? "true" : undefined}
      data-default-stacked-pair={stackedPair ? "true" : undefined}
      data-smart-appearance={
        hasPageAppearance(campaign, "product", page) ? "true" : undefined
      }
      style={{
        ...brochureFormatStyle(campaign),
        ...backgroundReadabilityStyle(readability, backgroundColor),
        ...pageAppearanceStyle(campaign, "product", page, brandFilterId),
        ...(backgroundFill
          ? { "--brochure-page-background": backgroundFill }
          : {}),
      }}
    >
      <BlueReferenceRowCopyAlignment pageRef={pageRef} />
      <PageAppearanceFilters
        campaign={campaign}
        kind="product"
        page={page}
        id={brandFilterId}
      />
      {backgroundImage && (
        <img
          className="brochure-page-background-image"
          src={backgroundImage}
          alt=""
          aria-hidden="true"
        />
      )}
      {page.image && (
        <div
          className="brochure-page-art"
          {...rotate("page-image", t("Page artwork"), {
            backgroundImage: `url(${page.image})`,
          })}
        />
      )}
      <PageArtwork
        campaign={artworkCampaign}
        pageKey={pageKey}
        onChange={onArtworkChange}
        onRemove={onArtworkRemove}
        renderProductBanner={(artwork, change) => <ProductBannerArtwork artwork={artwork} campaign={campaign} onChange={change} />}
      />
      {showApplePageMark && !customAppleMark && (
        <ApplePageBranding
          campaign={campaign}
          products={page.products}
          pageKey={pageKey}
          onChange={onCampaignAssetChange}
        />
      )}
      {hasPageDecorations && (
        <PageDecorations
          campaign={
            categoryTitle !== undefined && pageConfig?.headerText === undefined
              ? {
                  ...campaign,
                  pages: {
                    ...campaign.pages,
                    [page.index]: { ...pageConfig, headerText: categoryTitle },
                  },
                }
              : campaign
          }
          page={page}
          onAssetChange={onCampaignAssetChange}
          onChange={onPageDecorationChange}
        />
      )}
      <div
        className="brochure-products"
        style={{
          top: productTop === verticalInset ? `${PRODUCT_PAGE_SIDE_INSET}cqw` : `${productTop}%`,
          bottom: page.showFooter ? `${productBottom}%` : `${PRODUCT_PAGE_SIDE_INSET}cqw`,
          left: `${PRODUCT_PAGE_SIDE_INSET}%`,
          right: `${PRODUCT_PAGE_SIDE_INSET}%`,
          gridTemplateRows: bannerOffer
            ? "12% repeat(3, minmax(0, 1fr))"
            : page.layout === "grid7" && productRows === 3
              ? "1.08fr 1.08fr 1fr"
            : page.layout === "tv7" && productRows === 3
              ? "1.13fr 1fr 1.13fr"
              : !page.products.some((item) => item.brochureCardSize) &&
                (page.layout === "tv8" || page.layout === "balanced8")
              ? page.layout === "tv8"
                ? reference ? "1fr 1.45fr 1fr" : "1fr 1.6fr 1fr"
                : "1fr 1.18fr 1.03fr"
              : `repeat(${productRows}, minmax(0, 1fr))`,
          gridAutoRows: "minmax(0, 1fr)",
          ...productGridStyle(campaign, page.spacing),
          ...(twoRowGap
            ? { rowGap: useDefaultReferenceGap ? "4cqw" : "3.35cqw" }
            : useReferenceRowGap
              ? { rowGap: page.layout === "tv8" ? "2.4cqw" : "3.2cqw" }
              : {}),
          ...pageBannerProductStyle(
            artworkCampaign,
            pageKey,
            productTop,
          ),
        }}
      >
        {page.products.map((product: Product, gridIndex: number) => (
          <ProductCard
            key={product.code}
            campaign={campaign}
            product={product}
            appleBranding={
              reference && isAppleProduct(product)
                ? showApplePageMark ? "page" : !appleOnly ? "offer" : undefined
                : undefined
            }
            appleResellerWithCopy={Boolean(reference) && page.products.length > 1}
            onCampaignAssetChange={onCampaignAssetChange}
            light={light}
            pageColor={backgroundColor}
            appearanceTextColor={
              pageAppearanceFor(campaign, "product", page).textColor
            }
            priceLogo={priceLogo}
            installments={installmentCount(campaign)}
            interior
            hero={
              ["feature", "feature3"].includes(page.layout) &&
              product === page.products[0]
            }
            brandHeaderAtTop={
              !reference &&
              (october || bluePage) &&
              page.products.every(isAppleProduct) &&
              footerConfig.showHeader !== false
            }
            onEditImage={onEditImage}
            onEditDetails={onEditDetails}
            onEditPrice={onEditPrice}
            onEditSavings={onEditSavings}
            onEditScreen={onEditScreen}
            onDropImage={onDropImage}
            onMove={onMove}
            onRemoveProduct={onRemoveProduct}
            onPlaceImage={onPlaceImage}
            onResizeCard={onResizeCard}
            onLayoutRegion={onLayoutRegion}
            onReorderDetails={onReorderDetails}
            onProductChange={onProductChange}
            layout={page.layout}
            gridIndex={gridIndex}
            gridPlacement={centeredGrid?.[gridIndex]}
            onProductDragStart={onProductDragStart}
            onProductDragEnd={onProductDragEnd}
            onProductDragOver={onProductDragOver}
            onProductDrop={onProductDrop}
            draggingCode={draggingCode}
            dropCode={dropCode}
          />
        ))}
      </div>
      {page.showFooter && !october && (
        <div className="brochure-interior-brand-footer">
          {footerConfig.showFooterLogo !== false && (
            <CampaignAssetArtwork
              campaign={campaign}
              assetKey={`product-${page.index}-neptun`}
              label="NEPTUN footer logo"
              onChange={onCampaignAssetChange}
              defaultWidth="12cqw"
            >
              {reference ? (
                <img
                  className="drilonin-footer-logo"
                  src="/brochure-presets/october/neptun-footer.svg"
                  alt="NEPTUN"
                  draggable={false}
                />
              ) : (
                <NeptunWordmark
                  dark={!light}
                  campaign={campaign}
                  backgroundColor={pageBackgroundColor(
                    campaign,
                    "product",
                    page,
                  )}
                />
              )}
            </CampaignAssetArtwork>
          )}
          {footerConfig.showFooterLine !== false && (
            <span
              className="brochure-interior-footer-line"
              style={
                reference ? { color: footerConfig.footerLineColor } : undefined
              }
            />
          )}
          {page.showFooterPageNumber && <b>{page.index + 2}</b>}
        </div>
      )}
    </section>
  );
}

export interface StoresPageProps extends BrochurePageProps {
  onPlaceStore?: StoresElementProps["onChange"];
  onReorderStore?: (from: number, to: number) => void;
  onElementChange?: StoresElementProps["onChange"];
  onElementHide?: StoresElementProps["onHide"];
}

export function StoresPage(props: StoresPageProps) {
  const campaign = blackFridayStoresPageContent(campaignForPageAppearance(props.campaign, "stores"));
  return (
    <BrochureFormatFrame campaign={campaign} kind="stores">
      <RegularStoresPage {...props} campaign={campaign} />
    </BrochureFormatFrame>
  );
}

function RegularStoresPage({
  settings = defaultStores,
  campaign,
  onPlaceStore,
  onReorderStore: _onReorderStore,
  onArtworkChange,
  onArtworkRemove,
  onCampaignAssetChange,
  onElementChange,
  onElementHide,
  onHideStore,
  onStoreChange,
  onContactChange,
}: StoresPageProps) {
  const rotate = useBrochureRotation("stores");
  const brandFilterId = `page-brand-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const black = isBlackFridayBrochure(campaign);
  const backgroundImage = pageBackgroundImage(campaign, "stores");
  const readability = black &&
    backgroundImage === blackFridayReference.background &&
    pageBackgroundColor(campaign, "stores") === "#111213"
      ? backgroundReadability({ kind: "solid", color: "#111213" })
      : pageBackgroundReadability(campaign, "stores");
  const light = readability.light;
  const backgroundFill =
    (backgroundImage
      ? pageBackgroundColor(campaign, "stores")
      : pageBackgroundFill(campaign, "stores")) || (light ? "#e4e4e4" : "");
  const stores = campaign.storesSnapshot?.stores || settings.stores || [];
  const entries = storePageEntries(campaign, stores);
  const contact = visibleContact(
    campaign,
    campaign.storesSnapshot?.contact || settings.contact || {},
  );
  const servicePhones = isReferenceStoresDesign(campaign) || black
    ? String(contact.servicePhones || "").replace(/\s*[·;]\s*/g, "\n")
    : contact.servicePhones;
  const headingBox = storesHeadingPlacement(campaign);
  const headingFontSize = Math.max(1, Math.min(8, campaign.storesHeadingFontSize || 3.2));
  const element = (
    kind: string,
    placement: Box,
    children: React.ReactNode,
    className = "",
  ) => (
    <StoresElement
      campaign={campaign}
      kind={kind}
      onChange={kind === "awards" ? undefined : onElementChange}
      onHide={kind === "awards" ? undefined : onElementHide}
      defaultPlacement={storesReferencePlacement(campaign, kind, placement)}
      className={className}
    >
      {children}
    </StoresElement>
  );
  const editableText = (
    value: string | undefined,
    save?: (value: string) => void,
  ) => ({
    contentEditable: Boolean(save),
    suppressContentEditableWarning: true,
    onBlur: save
      ? (event: React.FocusEvent<HTMLElement>) => {
          const text = (event.currentTarget.textContent || "").trim();
          if (text !== String(value || "")) save(text);
        }
      : undefined,
    onKeyDown: save
      ? (event: {
          key: string;
          preventDefault: () => void;
          currentTarget: { blur: () => void };
        }) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }
      : undefined,
  });
  return (
      <section
        className={`brochure-page brochure-stores ${isOctoberBrochure(campaign) ? "brochure-october" : ""} ${black ? "brochure-black-friday stores-black-reference" : ""} stores-reference-page ${isReferenceStoresDesign(campaign) ? "stores-brand-reference" : ""} stores-element-canvas has-background-readability ${readability.needsSurface ? "needs-contrast-surfaces" : ""} ${light ? "custom-light stores-gray" : "stores-blue"}`}
        data-drilonin-design={
          driloninDesign(campaign)
            ? campaign.brochureReferenceDesign
            : undefined
        }
        data-brand-logo-mode={brandLogoRenderMode(campaign)}
        data-smart-appearance={
          hasPageAppearance(campaign, "stores") ? "true" : undefined
        }
        style={{
          ...brochureFormatStyle(campaign),
          ...backgroundReadabilityStyle(
            readability,
            pageBackgroundContrastColor(campaign, "stores"),
          ),
          ...pageAppearanceStyle(campaign, "stores", undefined, brandFilterId),
          ...(backgroundFill ? { background: backgroundFill } : {}),
        }}
      >
        <PageAppearanceFilters
          campaign={campaign}
          kind="stores"
          id={brandFilterId}
        />
        {backgroundImage && (
          <img
            className="brochure-page-background-image"
            src={backgroundImage}
            alt=""
            aria-hidden="true"
          />
        )}
        <PageArtwork
          campaign={campaign}
          pageKey="stores"
          onChange={onArtworkChange}
          onRemove={onArtworkRemove}
          renderProductBanner={(artwork, change) => <ProductBannerArtwork artwork={artwork} campaign={campaign} onChange={change} />}
        />
        <StoresElement
          campaign={campaign}
          kind="headingRibbon"
          onChange={onElementChange}
          onHide={onElementHide}
          defaultPlacement={{ ...headingBox, ...campaign.storesElementPlacements?.heading }}
          className="stores-heading-ribbon-element"
        >
          <span
            className="stores-heading-ribbon"
            style={{
              background:
                campaign.storesHeadingRibbonColor ||
                (light ? "#0b80bb" : "#ffffff"),
            }}
          />
        </StoresElement>
        <StoresElement
          campaign={campaign}
          kind="heading"
          onChange={onElementChange}
          onHide={onElementHide}
          defaultPlacement={headingBox}
          className="stores-heading-text-element"
        >
          <span
            className="stores-heading"
            style={{
              fontSize: `${headingFontSize / (headingBox.width / 100)}cqw`,
              color: campaign.storesHeadingTextColor || (light ? "#ffffff" : "#1c4075"),
            }}
            {...inlineText(
              contact.storesHeading || "DYQANET",
              t("Stores heading"),
              onContactChange
                ? (value) => onContactChange("storesHeading", value)
                : undefined,
            )}
          >
            {contact.storesHeading || "DYQANET"}
          </span>
        </StoresElement>
        {element(
          "hajde",
          { x: black ? 30 : light ? 34 : 20, y: 7.6, width: black ? 40 : 32, height: black ? 9.4 : 6.2 },
          <div className="stores-hajde">
            <img
              src={black
                ? campaign.brandAssets?.storesHajde || (light
                    ? "/brochure-presets/october/hajde.svg"
                    : "/brochure-presets/october/hajde-white.svg")
                : brochureAssetSource(campaign, "storesHajde", light)}
              alt="hajde!"
              draggable={false}
            />
          </div>,
        )}
        {!light &&
          element(
            "awards",
            { x: 70, y: 9, width: 23, height: 7.5 },
            <AwardBadges
              campaign={campaign}
              onChange={onCampaignAssetChange}
              scope="stores"
            />,
          )}
        {element(
          "locations",
          { x: 3.4, y: black ? 22 : 17.7, width: 93.2, height: black ? 61.2 : 68.4 },
          <div className="stores-grid stores-element-canvas">
            {entries.map(({ key, store, online }, index) => {
              const lines = online
                ? {
                    city: campaign.storeFields?.city === false ? "" : "ONLINE",
                    name: "",
                    address:
                      campaign.storeFields?.address === false
                        ? ""
                        : contact.onlineEmail,
                    phone:
                      campaign.storeFields?.phone === false
                        ? ""
                        : contact.onlinePhone,
                  }
                : visibleStoreLines(campaign, store);
              const save = (field: "city" | "name" | "address" | "phone") =>
                online
                  ? onContactChange &&
                    ((value: string) =>
                      onContactChange(
                        field === "address" ? "onlineEmail" : "onlinePhone",
                        value,
                      ))
                  : onStoreChange &&
                    ((value: string) => onStoreChange(key, field, value));
              return (
                <StoresElement
                  key={key}
                  campaign={campaign}
                  scope="store"
                  kind={String(key)}
                  onChange={onPlaceStore}
                  onHide={onHideStore}
                  defaultPlacement={storePlacement(
                    campaign,
                    key,
                    index,
                    entries.length,
                  )}
                  className="stores-card-wrapper"
                >
                  <div
                    className={`store-spot ${online ? "stores-online-spot" : ""}`}
                  >
                    {campaign.storeFields?.icon !== false &&
                      iconVisible(
                        campaign,
                        online ? "onlineCart" : "storePin",
                      ) &&
                      (!online || !light || driloninDesign(campaign)) && (
                        <span className="store-pin" {...rotate(`icon:${key}`, `${t("Store icon")} · ${lines.city}`)}>
                          {iconSource(
                            campaign,
                            online ? "onlineCart" : "storePin",
                          ) ? (
                            <img
                              src={iconSource(
                                campaign,
                                online ? "onlineCart" : "storePin",
                              )}
                              alt=""
                              draggable={false}
                            />
                          ) : online && driloninDesign(campaign) ? (
                            <img
                              className="brochure-online-store-icon"
                              src="/brochure-presets/drilonin/online-store.png"
                              alt=""
                              draggable={false}
                            />
                          ) : online ? (
                            <svg viewBox="0 0 64 64" aria-hidden="true">
                              <path
                                d="M5 8h8l7 35h30l7-25H17M21 49h31M27 57a3 3 0 1 0 0 .1M48 57a3 3 0 1 0 0 .1"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          ) : (
                            <svg viewBox="0 0 48 64" aria-hidden="true">
                              <path
                                fillRule="evenodd"
                                d="M24 1C10.7 1 0 11.7 0 25c0 17.1 24 38 24 38s24-20.9 24-38C48 11.7 37.3 1 24 1Zm0 34a10 10 0 1 1 0-20 10 10 0 0 1 0 20Z"
                              />
                            </svg>
                          )}
                        </span>
                      )}
                    <strong
                      {...rotate(`city:${key}`, `${t("Store city")} · ${lines.city}`)}
                      {...(!online
                        ? editableText(lines.city, save("city"))
                        : {})}
                    >
                      {lines.city}
                    </strong>
                    {lines.name && (
                      <b {...rotate(`name:${key}`, `${t("Store name")} · ${lines.city}`)} {...editableText(lines.name, save("name"))}>
                        {lines.name}
                      </b>
                    )}
                    {lines.address && (
                      <span
                        className="store-address"
                        {...rotate(`address:${key}`, `${t("Store address")} · ${lines.city}`)}
                        {...editableText(lines.address, save("address"))}
                      >
                        {lines.address}
                      </span>
                    )}
                    <span
                      className="store-phone"
                      {...rotate(`phone:${key}`, `${t("Store phone")} · ${lines.city}`)}
                      {...editableText(lines.phone, save("phone"))}
                    >
                      {lines.phone}
                    </span>
                  </div>
                </StoresElement>
              );
            })}
          </div>,
        )}
        {element(
          "disclaimer",
          { x: 3.4, y: 87, width: 56.8, height: 7.7 },
          <div className="stores-disclaimer">
            {campaign.contactVisibility?.membershipDisclaimer !== false && (
              <strong
                className="stores-members-note"
                {...rotate("membership", t("Membership note"))}
                {...inlineText(
                  contact.membershipDisclaimer ||
                    "*çmimet haPPy vlejnë vetëm për anëtarët e programit haPPy",
                  t("Membership note"),
                  onContactChange
                    ? (value) => onContactChange("membershipDisclaimer", value)
                    : undefined,
                )}
              >
                {contact.membershipDisclaimer ||
                  "*çmimet haPPy vlejnë vetëm për anëtarët e programit haPPy"}
              </strong>
            )}
            <p
              {...rotate("disclaimer", t("Brochure disclaimer"))}
              {...editableText(
                contact.disclaimer,
                onContactChange &&
                  ((value: string) => onContactChange("disclaimer", value)),
              )}
            >
              {contact.disclaimer}
            </p>
          </div>,
        )}
        {element(
          "service",
          { x: 61.4, y: 87, width: 14.8, height: 7.7 },
          <div className="stores-service">
            <img
              {...rotate("service-logo", "Elektro-Servis Kosova")}
              src={campaign.brandAssets?.service || (!light
                ? "/brochure-presets/october/service-white.svg"
                : brochureAssetSource(campaign, "service", light))}
              alt="Elektro-Servis Kosova"
              draggable={false}
            />
            <span
              {...rotate("service-address", t("Service address"))}
              {...editableText(
                contact.serviceAddress,
                onContactChange &&
                  ((value: string) => onContactChange("serviceAddress", value)),
              )}
            >
              {contact.serviceAddress}
            </span>
            <span
              {...rotate("service-phone", t("Service phone"))}
              {...editableText(
                servicePhones,
                onContactChange &&
                  ((value: string) => onContactChange("servicePhones", value)),
              )}
            >
              {servicePhones}
            </span>
          </div>,
        )}
        {campaign.contactVisibility?.group !== false &&
          element(
            "balfin",
            { x: 78.5, y: 86.9, width: 18.2, height: 7.2 },
            <div className="stores-balfin">
              <img
                src={campaign.brandAssets?.balfin || (!light
                  ? "/brochure-presets/october/balfin-white.svg"
                  : brochureAssetSource(campaign, "balfin", light))}
                alt="Part of BALFIN Group"
                draggable={false}
              />
            </div>,
          )}
        {element(
          "social",
          { x: 3.4, y: 96, width: 93.2, height: 2.6 },
          <div className="stores-social">
            {["email", "website", "facebook", "instagram"]
              .filter((field) => campaign.contactVisibility?.[field] !== false)
              .map((field) => (
                <span key={field}>
                  <SocialIcon type={field} campaign={campaign} />
                  <span
                    {...editableText(
                      contact[field],
                      onContactChange &&
                        ((value: string) => onContactChange(field, value)),
                    )}
                  >
                    {contact[field]}
                  </span>
                </span>
              ))}
          </div>,
        )}
      </section>
  );
}

export function BrochureFooter({
  campaign,
  onChange,
  onPlacementChange,
  onTextChange,
}: {
  campaign: Campaign;
  onChange?: CampaignAssetChange;
  onPlacementChange?: CoverElementProps["onChange"];
  onTextChange?: (field: "dateText" | "paymentText", value: string) => void;
}) {
  const rotate = useBrochureRotation("footer");
  const design = campaign.brochureFooter || {};
  if (design.visible === false) return null;
  const editable = (
    field: "dateText" | "paymentText",
  ): React.HTMLAttributes<HTMLSpanElement> =>
    onTextChange
      ? {
          contentEditable: true,
          suppressContentEditableWarning: true,
          role: "textbox",
          "aria-label": t(
            field === "dateText"
              ? "Brochure dates text"
              : "Footer payment text",
          ),
          onPointerDown: (event) => event.stopPropagation(),
          onBlur: (event) => {
            const value = event.currentTarget.textContent || "";
            const original =
              field === "paymentText"
                ? paymentTextFor(campaign)
                : (design.dateText ?? footerDateText(campaign));
            if (value !== original) onTextChange(field, value);
          },
          onKeyDown: (event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          },
          onPaste: (event) => {
            event.preventDefault();
            document.execCommand(
              "insertText",
              false,
              event.clipboardData.getData("text/plain").replace(/\n/g, " "),
            );
          },
        }
      : {};
  const reference = design.style === "reference";
  const showAwards = design.showAwards !== false;
  const fadeEnd = !reference && design.fadeEnd === true;
  const height = design.height ?? (reference ? 5 : 4);
  const dates = (
    <span
      key={`dates:${design.dateText ?? footerDateText(campaign)}`}
      className="brochure-footer-dates"
      {...rotate("dates", t("Brochure dates text"), { fontSize: `${design.dateSize ?? (reference ? 2 : 1.9)}cqw` })}
      {...editable("dateText")}
    >
      {reference || fadeEnd ? (
        <ReferenceFooterValidity
          text={design.dateText ?? footerDateText(campaign)}
        />
      ) : (
        (design.dateText ?? footerDateText(campaign))
      )}
    </span>
  );
  const payment = (
    <span
      key={`payment:${paymentTextFor(campaign)}`}
      className="brochure-footer-payment"
      {...rotate("payment", t("Footer payment text"), { fontSize: `${design.paymentSize ?? (reference ? 2 : 1.45)}cqw` })}
      {...editable("paymentText")}
    >
      {reference || fadeEnd ? (
        <ReferenceFooterPayment text={paymentTextFor(campaign)} />
      ) : (
        paymentTextFor(campaign)
      )}
    </span>
  );
  return (
    <CoverElement
      campaign={campaign}
      kind="footer"
      className="brochure-footer-element"
      defaultPlacement={{
        x: 0,
        y: 100 - height - (design.bottom ?? 3) / 13.5,
        width: 100,
        height,
      }}
      onChange={onPlacementChange}
    >
      <div
        className={`brochure-offer-footer ${reference ? "reference-offer-footer" : ""} ${!showAwards ? "brochure-footer-no-awards" : ""} ${fadeEnd ? "brochure-footer-fading" : ""}`}
        style={{
          color: coverTextColor(campaign, "coverFooterColor"),
          ...(!reference
            ? {
                gridTemplateColumns: `${design.dateWidth ?? 34}% 1fr${showAwards ? " 20%" : ""}`,
              }
            : {}),
          ...(fadeEnd
            ? {
                background: `linear-gradient(90deg, ${design.from || "#ff4228"} 0%, ${design.from || "#ff4228"} 58%, ${design.from || "#ff4228"}00 100%)`,
              }
            : design.from || design.to
              ? {
                  background: `linear-gradient(90deg, ${design.from || "#f3432b"} 0%, ${design.from || "#f3432b"} 38%, ${design.to || "#205785"} 100%)`,
                }
              : {}),
        }}
      >
        {reference ? (
          <>
            {payment} {dates}
          </>
        ) : (
          <>
            {dates}
            {payment}
            {showAwards && (
              <AwardBadges campaign={campaign} onChange={onChange} />
            )}
          </>
        )}
      </div>
    </CoverElement>
  );
}

function footerDateText(campaign: Campaign) {
  const reference = campaign.brochureFooter?.style === "reference";
  const compact = reference || campaign.brochureFooter?.fadeEnd === true;
  const sameYear =
    !campaign.startDate ||
    !campaign.endDate ||
    campaign.startDate.slice(0, 4) === campaign.endDate.slice(0, 4);
  return `Vlen ${formatDates(campaign.startDate, campaign.endDate, !compact || !sameYear, campaign.brochureFooter?.fadeEnd)}${reference ? ", në dyqane dhe online." : ""}`;
}

export function AwardBadges({
  campaign,
  onChange,
  scope = "cover",
}: {
  campaign: Campaign;
  onChange?: CampaignAssetChange;
  scope?: string;
}) {
  const width = scope === "stores"
    ? "9.6cqw"
    : isOctoberBrochure(campaign)
      ? "8.2cqw"
      : "4.9cqw";
  return (
    <div className="brochure-awards">
      {(["bestbuy", "qudal"] as const).map((id) => (
        <CampaignAssetArtwork
          key={id}
          campaign={campaign}
          assetKey={`${scope}-${id}`}
          label={id === "bestbuy" ? "BestBuy Award" : "QUDAL Quality Medal"}
          onChange={onChange}
          defaultWidth={width}
        >
          <img
            className="award-badge"
            src={campaign.brandAssets?.[id] || `/brochure-presets/october/${id}.png`}
            alt={id === "bestbuy" ? "BestBuy Award" : "QUDAL Quality Medal"}
            draggable={false}
          />
        </CampaignAssetArtwork>
      ))}
    </div>
  );
}

function SocialIcon({
  type,
  campaign,
}: {
  type: string;
  campaign: Partial<Campaign>;
}) {
  if (!iconVisible(campaign, type)) return null;
  const custom = iconSource(campaign, type);
  if (custom)
    return (
      <img
        className="stores-custom-social-icon"
        src={custom}
        alt=""
        draggable={false}
      />
    );
  if (type === "email")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m3 6 9 7 9-7" />
      </svg>
    );
  if (type === "website")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M2 12h20M12 2c3 3 4 6 4 10s-1 7-4 10c-3-3-4-6-4-10s1-7 4-10Z" />
      </svg>
    );
  if (type === "facebook")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="3" />
        <path d="M14.5 21v-8h2.5l.4-3h-2.9V8.4c0-.9.3-1.4 1.5-1.4h1.5V4.3A20 20 0 0 0 15.2 4c-2.5 0-4.2 1.5-4.2 4.3V10H8.5v3H11v8" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle className="social-icon-dot" cx="18" cy="6" r="1" />
    </svg>
  );
}
