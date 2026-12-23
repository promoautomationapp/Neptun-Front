import type { z } from "zod";
import type {
  BrochureDefaults,
  brochureReferenceDesignSchema,
  ProductDesignDefaults,
  LogoAsset,
  LogoRule,
  IconDefault,
  CampaignType,
} from "../features/settings/settings.schema";
export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type DetailTextCase = "original" | "uppercase" | "lowercase";
export interface PageDecorationDefaults {
  showHeader?: boolean;
  showOnlineLogo?: boolean;
  showFooterLogo?: boolean;
  showFooterLine?: boolean;
  footerLineColor?: string;
  footerLogoColor?: string;
  headerColor?: string;
  headerTextColor?: string;
}
export interface BrochurePresetDefinition {
  id: string;
  name: string;
  design: Partial<Campaign>;
}
export interface PageLayout extends PageDecorationDefaults {
  templatePageIndex?: number;
  headerText?: string;
  footerNumber?: string;
  showFooter?: boolean;
  showFooterPageNumber?: boolean;
  spacing?: Record<string, JsonValue>;
  layout?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  image?: string;
  backgroundGradient?: Gradient | null;
  [key: string]: JsonValue | Gradient | undefined;
}
export interface Gradient {
  from: string;
  to: string;
  angle: number;
}
export interface Store {
  id?: string;
  visible?: boolean;
  city: string;
  name: string;
  address: string;
  phone: string;
}
export interface Settings {
  stores: Store[];
  contact: Record<string, string>;
  offerStyle?: string;
  savingMode?: string;
  brochure?: BrochureDefaults;
  customFormats?: Array<{
    id: string;
    name: string;
    width: number;
    height: number;
    visible: boolean;
  }>;
  productDesign?: ProductDesignDefaults;
  logoLibrary?: LogoAsset[];
  logoRules?: LogoRule[];
  hiddenBuiltinLogos?: string[];
  brandAssets?: Record<string, string>;
  brandLogos?: Record<string, string>;
  iconDefaults?: Record<string, IconDefault>;
  automaticSavings?: {
    enabled: boolean;
    amountThreshold: number;
    basis?: "offer-price" | "savings-amount";
  };
  categoryPathSavingModes?: Record<string, "amount" | "percentage">;
  categorySavingModes?: Record<string, CategorySavingRule>;
  campaignTypes?: CampaignType[];
  defaultCampaignTypeId?: string;
  brochurePresets?: BrochurePresetDefinition[];
  defaultBrochurePresetId?: string;
}
export type CampaignMutator = (draft: Campaign) => void;
export interface BrochureFooterDesign {
  style?: "bar" | "reference";
  visible?: boolean;
  fadeEnd?: boolean;
  showAwards?: boolean;
  dateText?: string;
  bottom?: number;
  height?: number;
  dateWidth?: number;
  dateSize?: number;
  paymentSize?: number;
  from?: string;
  to?: string;
}
export interface PageAppearance {
  textColor?: string;
  brandColor?: string;
  screenLabelColor?: string;
  priceStyle?: "auto" | "current" | "card";
}
export interface BrochureRecoveryEntry {
  id: string;
  deletedAt: string;
  deletedBy: string;
  restoredAt?: string;
  kind: "product" | "page" | "stores" | "back";
  title: string;
  pageNumber?: number;
  products?: Product[];
  neighbors?: string[];
  coverBanner?: boolean;
  page?: PageLayout;
  artwork?: Artwork[];
  appearance?: PageAppearance;
  assets?: Campaign["campaignAssets"];
  rotations?: Record<string, number>;
  elementOffsets?: Campaign["brochureElementOffsets"];
  includeStoresFooter?: boolean;
  storesDisplayVersion?: number;
}
export interface Campaign {
  brochureWorkflowVersion?: 1;
  skipDuplicateInverterDetail?: boolean;
  wifiAbovePhoto?: boolean;
  pmCanEditBrochure?: boolean;
  brochureEditLock?: { ownerId: string; ownerName: string; lockedAt: string };
  sharedProductDefaults?: boolean;
  /** Retain the product defaults saved by the original Monthly release. */
  monthlyProductDefaults?: boolean;
  brochureRecovery?: BrochureRecoveryEntry[];
  removedBannerOffers?: BannerProduct[];
  pageAppearances?: Record<string, PageAppearance>;
  uppercaseFirstFilledDetail?: boolean;
  updatedBy?: string;
  brochurePresetId?: string;
  brochureElementRotations?: Record<string, number>;
  brochureElementOffsets?: Record<string, { x: number; y: number }>;
  brochureReferenceDesign?: z.infer<typeof brochureReferenceDesignSchema>;
  includeBackCover?: boolean;
  brandLogoMode?: "auto" | "white" | "dark" | "original";
  brandLogoColor?: string;
  brandPreparation?: Record<
    string,
    {
      source: string;
      attemptedAt: string;
      status: "pending" | "ready" | "failed";
      url?: string;
    }
  >;
  coverBrandTagline?: string;
  brochureVisualStyle?: "current" | "october";
  pageDecorationDefaults?: PageDecorationDefaults;
  brochureFooter?: BrochureFooterDesign;
  disabledAt?: string | null;
  disabledBy?: string | null;
  campaignLogo?: string;
  logoRules?: LogoRule[];
  logoRuleDefaults?: { cover: string; pages: string };
  productDesign?: ProductDesignDefaults;
  campaignAssets?: Record<
    string,
    { image?: string; hidden?: boolean; placement?: Placement }
  >;
  pricePalette?: {
    red: string;
    blue: string;
    blueBand: string;
    saving: string;
  };
  defaultsVersion?: number;
  coverLogoStyle?: string;
  showCoverMessage?: boolean;
  showCoverGradient?: boolean;
  iconDefaults?: Record<string, IconDefault>;
  storeFields?: {
    city: boolean;
    name: boolean;
    address: boolean;
    phone: boolean;
    icon: boolean;
  };
  contactVisibility?: Record<string, boolean>;
  storesHiddenElements?: string[];
  pageArtworks?: Record<string, Artwork[]>;
  coverElementPlacements?: Record<string, Placement>;
  coverOverlayGradient?: Partial<Gradient> & { opacity?: number };
  coverRibbonColors?: Pick<Gradient, "from" | "to">;
  coverProductLayout?: string;
  coverProductLayoutManual?: boolean;
  coverBannerProductCode?: string;
  coverTextColorOverrides?: Record<string, boolean>;
  coverMessageColor?: string;
  coverHeadlineColor?: string;
  coverTypeColor?: string;
  coverFooterColor?: string;
  coverGradientRegion?: string;
  storeOrder?: number[];
  automaticSavings?: {
    enabled: boolean;
    amountThreshold: number;
    basis?: "offer-price" | "savings-amount";
  };
  categoryPathSavingModes?: Record<string, "amount" | "percentage">;
  categorySavingModes?: Record<string, CategorySavingRule>;
  storePositions?: Record<string, Placement>;
  storesElementPlacements?: Record<string, Placement>;
  storesHeadingFontSize?: number;
  storesHeadingTextColor?: string;
  storesHeadingRibbonColor?: string;
  storeFooterElementPlacements?: Record<string, Placement>;
  storeFooterHiddenElements?: string[];
  includeStoresFooter?: boolean;
  storesDisplayVersion?: number;
  showInteriorFooter?: boolean;
  showFooterPageNumber?: boolean;
  coverLogoSource?: string;
  coverBackgroundImage?: string;
  productBackgroundColor?: string;
  productBackgroundGradient?: Gradient | null;
  productBackgroundImage?: string;
  storesBackgroundColor?: string;
  storesBackgroundGradient?: Gradient | null;
  storesBackgroundImage?: string;
  backBackgroundColor?: string;
  backBackgroundGradient?: Gradient | null;
  backBackgroundImage?: string;
  compactStoresFooterHeight?: number | string;
  brandLogos?: Record<string, string>;
  aiBackgroundChanged?: boolean;
  aiReviewedFieldHistory?: Record<string, string[]>;
  brochureImportWarnings?: Array<BrochureImportWarning | string>;

  version?: number;
  brochureFormat?: string;
  brochureFormatSnapshot?: {
    id: string;
    name: string;
    width: number;
    height: number;
  };
  aiReviewedFields?: Record<string, string>;
  aiReviewedTextSnapshot?: string;
  brandAssets?: Record<string, string>;
  coverBackgroundColor?: string;
  coverBackgroundGradient?: Gradient | null;
  coverHeadline?: string;
  coverHeadlinePosition?: string;
  coverHeadlineStyle?: string;
  coverImage?: string;
  coverProductCodes?: string[];
  coverTemplate?: string;
  createdAt?: string;
  customPriceLogo?: string;
  endDate?: string;
  id: string;
  includeStoresPage?: boolean;
  installments?: number;
  layout?: string;
  name: string;
  autoProductLayout?: boolean;
  centerSingleProductRows?: boolean;
  neptunLogoOption?: string;
  offerStyle?: string;
  pages?: Record<string, PageLayout>;
  paymentText?: string;
  priceLogo?: string;
  products: Product[];
  reviewComments?: CampaignReviewCommentsItem[];
  reviewPagePlacements?: Record<string, number>;
  reviewHistory?: CampaignReviewHistoryItem[];
  savingMode?: string;
  selectedStoreIndexes?: number[];
  showCoverBand?: boolean;
  coverBandVariant?: "uuu" | "hajde" | "online";
  showCoverHeadline?: boolean;
  showCoverLogo?: boolean;
  showOnlineStore?: boolean;
  startDate?: string;
  status?: string;
  storesSnapshot?: Settings;
  tagline?: string;
  theme?: string;
  type?: string;
  updatedAt?: string;
}

export interface CampaignCoverBackgroundGradient {
  angle?: number;
  from?: string;
  to?: string;
}

export interface CampaignProductsItemBrochureImagePlacement {
  scale?: number;
  x?: number;
  y?: number;
}

export interface CampaignReviewCommentsItem {
  position?: { x: number; y: number } | null;
  replies?: ReviewReply[];
  mention?: string | null;
  mentions?: string[];

  authorEmail?: string;
  createdAt?: string;
  fixed?: boolean;
  fixedAt?: string;
  fixedBy?: string;
  id?: string;
  pageIndex?: number;
  pageLabel?: string;
  text?: string;
}

export interface CampaignReviewHistoryItem {
  action?: string;
  actor?: string;
  at?: string;
  commentId?: string | null;
  id?: string;
  role?: string;
}

export interface CampaignStoresSnapshot {
  contact?: Record<string, string>;
  offerStyle?: string;
  savingMode?: string;
  stores?: CampaignStoresSnapshotStoresItem[];
}

export interface CampaignStoresSnapshotStoresItem {
  address?: string;
  city?: string;
  name?: string;
  phone?: string;
}

export interface SocialPost {
  notificationLanguage?: "sq" | "en";
  disabledAt?: string | null;
  disabledBy?: string | null;
  showGrid?: boolean;
  productGrid?: { rows: number; columns: number; gap: number };
  backgroundPrompt?: string;
  artworks?: Artwork[];
  logoCoords?: Record<string, Placement>;

  version?: number;
  aiReviewedFields?: Record<string, string>;
  background: Background;
  createdAt?: string;
  customHeight?: number;
  customLogo?: string;
  customLogoPosition?: string;
  customLogoScale?: number;
  customWidth?: number;
  detailStyle?: string;
  eventLogo?: string;
  eventLogoUpload?: string;
  eventPosition?: string;
  eventScale?: number;
  id: string;
  logoLayout?: string;
  logoPosition?: string;
  logoScale?: number;
  logoVariant?: string;
  name: string;
  neptunLogoUpload?: string;
  preset?: string;
  priceStyle?: string;
  products: Product[];
  quality?: string;
  revision?: number;
  savingMode?: string;
  showCustomLogo?: boolean;
  showDetails?: boolean;
  showEventLogo?: boolean;
  showInches?: boolean;
  showInstallments?: boolean;
  showNeptunLogo?: boolean;
  showLogoFooterLine?: boolean;
  showPrice?: boolean;
  showRegular?: boolean;
  showSaving?: boolean;
  showSpecs?: boolean;
  sourceCampaignId?: string | null;
  template?: string;
  textHtml?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface SocialPostBackground {
  angle?: number;
  color?: string;
  from?: string;
  image?: string;
  to?: string;
  type?: string;
}

export interface ProductImageSearch {
  status: "searching" | "found" | "not_found" | "failed";
  requestKey: string;
  requestId: string;
  sourceUrl?: string;
  imageUrl?: string;
  matchedName?: string;
  message?: string;
  negativeCached?: boolean;
  cooldownUntil?: string;
  searchOutcome?: "not_found" | "verification_unavailable";
  retryable?: boolean;
}

export interface BrochureImportWarning {
  kind?: "shared-order" | "set-position-conflict";
  severity?: "info" | "warning";
  relatedRows?: number[];
  relatedCodes?: string[];
  positions?: string[];
  position?: string;
  row: number;
  code: string;
  name: string;
  message: string;
}

export interface Product {
  hasInverter?: boolean;
  brochureSavings?: {
    value: number;
    type: "amount" | "percentage";
    regular: number;
    sale: number;
  };
  brochureSavingsManual?: true;
  brochureInstallment?: { amount: number; count: number; sale: number };
  bannerMonthly?: { amount: number; count: number; sale: number };
  brochureInstallmentCount?: number;
  brochureCode?: string;
  /** Imported offers remain editable even when their code is absent from the catalog. */
  catalogMissing?: boolean;
  missingCatalogCodes?: string[];
  excelSource?: {
    row: number;
    cells: Record<string, string>;
    catalogBrand?: string;
    sheetBrand?: string;
    preserveWorksheet?: true;
    separateAnnotations?: true;
    namedFinishes?: true;
    refineCutout?: true;
    finish?: string;
    detailsHeader?: string;
    placeholderName?: string;
  };
  imageSearch?: ProductImageSearch;
  bundleCodes?: string[];
  bundleProducts?: Product[];
  /** A worksheet position groups the members beneath the standard offer details. */
  brochureSharedBundleDetails?: true;
  brochureDetails?: Array<string | { key: string; text: string; manual?: boolean }>;
  brochureDetailOrderManual?: boolean;
  /** Campaign-only wording overrides; original Excel/catalog facts stay intact. */
  brochureSourceDetailEdits?: Record<string, string>;
  brochureVariants?: BrochureVariant[];
  productArtworks?: Artwork[];
  screenArtwork?: ScreenArtwork;
  brochurePage?: number;
  brochureOrder?: number;
  /** Keep the existing card when a worksheet correction changes its caption or finishes. */
  brochureKeepSlot?: boolean;
  /** A worksheet position marker, converted to page artwork on import. */
  brochureBanner?: true;
  brochureCardSize?: { width: number; height: number };
  brochureContentPlacement?: Record<string, Placement>;
  savingsBadge?: {
    backgroundColor?: string;
    textColor?: string;
    image?: string;
    sizePercent?: number;
  };
  bundlePanelColor?: string;
  bundleMemberDetails?: Record<string, string>;
  setSourceRows?: number[];
  /** Optional left/right/bottom choice; older snapshots may retain an open string. */
  detailPlacement?: string;
  detailBlockPlacements?: Record<
    string,
    Placement & { fontScale?: number; textCase?: DetailTextCase }
  >;
  detailBlockStyles?: Record<
    string,
    DetailStyle | "filled" | "outline" | "auto"
  >;
  offerPlacements?: Record<string, Placement>;
  offerStyle?: string;
  priceStyle?: string;
  savingMode?: string;
  aiReviewedImageSource?: string;
  aiReviewedPreparationRevision?: number;
  aiReviewedBackgroundSignature?: string;
  aiInchesEmbedded?: boolean;
  aiPreparationRevision?: number;
  aiPreparedScreenInches?: number | null;
  aiAnnotationStyle?: string;
  aiBackgroundSignature?: string;
  aiCutoutProvider?: string;
  aiCutoutValidated?: boolean;
  aiCutoutValidationVersion?: number;
  aiAnnotationCleanup?: boolean;
  aiCutoutReviewRevision?: number;
  aiCutoutReviewAccepted?: boolean;
  originalImage?: string;
  autoSpecsDisabled?: boolean;
  hideWarranty?: boolean;
  hideColors?: boolean;
  brochureColorSwatches?: BrochureColorSwatch[];
  postImagePlacement?: Placement;
  screenLabelInches?: number;
  screenAnnotationPlacement?: ScreenAnnotationPlacement;
  features?: JsonValue;

  id?: string;
  thumbnail?: string;
  preview?: string;
  localImage?: string;
  currency?: string;
  categoryPath?: string;
  sourceMissing?: boolean;
  sourceMissingSince?: string | null;
  availability?: string;
  url?: string;
  aiOriginalImage?: string;
  brand?: string;
  brandImageUrl?: string;
  brandLogo?: string;
  brochureBrandManual?: boolean;
  hideBrandLogo?: boolean;
  brochureImagePlacement?: ProductBrochureImagePlacement | null;
  brochureImageManual?: boolean;
  brochurePhotoDefault?: { image: string; chosenAt: string };
  brochurePhotoLocalOnly?: boolean;
  category?: string;
  code: string;
  confirmedAboveRegular?: boolean;
  cutoutStatus?: string;
  description?: string;
  image?: string;
  imageChoices?: string[];
  imageUrl?: string;
  images?: string[];
  model?: string;
  name: string;
  positioned?: boolean;
  postDetails?: string;
  regular?: number | string | null;
  sale?: string | number;
  scale?: number;
  showImage?: boolean;
  skipAiCutout?: boolean;
  source?: string;
  specs?: Record<string, string>;
  subcategory?: string;
  warranty?: string;
  x?: number;
  y?: number;
}

export interface ProductBrochureImagePlacement {
  allowOverflow?: boolean;
  fittedFrame?: boolean;
  scale?: number;
  x?: number;
  y?: number;
}

export interface Placement {
  textPosition?: "balanced" | "original";
  hidden?: boolean;
  horizontalLength?: number;
  verticalLength?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  scale?: number;
  rotation?: number;
}
export interface ScreenAnnotationPlacement extends Placement {
  /** Offsets expressed as percentages of the photo-anchored label frame. */
  laptopBezel?: boolean;
  photoOffsetX?: number;
  photoOffsetY?: number;
}
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export type BannerProduct = Pick<
  Product,
  | "code"
  | "name"
  | "image"
  | "excelSource"
  | "brochureSavings"
  | "brochureSavingsManual"
  | "savingMode"
  | "brand"
  | "brandLogo"
  | "brandImageUrl"
  | "brochureBrandManual"
  | "regular"
  | "sale"
  | "confirmedAboveRegular"
  | "brochureInstallment"
  | "bannerMonthly"
  | "brochureInstallmentCount"
  | "brochureVariants"
  | "brochureColorSwatches"
  | "hideColors"
  | "catalogMissing"
  | "category"
  | "categoryPath"
  | "hideBrandLogo"
  | "warranty"
  | "specs"
  | "brochureDetails"
  | "url"
> & {
  hideBannerDetails?: boolean;
  hideBannerCopy?: boolean;
  bannerDisplayName?: string;
  bundlePhotos?: {
    code: string;
    name: string;
    image?: string;
    url?: string;
    placement?: BannerContentPlacement;
  }[];
};
export type BannerContentPlacement = Required<Pick<Placement, "x" | "y" | "scale">>;
export type BannerOfferPlacement = Partial<Pick<Artwork,
  | "bannerOfferPlacement"
  | "bannerPhotoPlacement"
  | "bannerCopyPlacement"
  | "bannerPricePlacement"
  | "bannerDetailsPlacement"
  | "bannerSavingsPlacement"
>>;

export interface Artwork {
  /** A page banner reserves the product grid beneath its visible frame. */
  layoutRole?: "banner";
  bannerGradient?: { endColor: string; angle: number };
  bannerFillOpacity?: number;
  bannerProductLink?: { url: string; area?: "whole" | "right" };
  bannerSavingsOffset?: { x: number; y: number };
  bannerOfferPlacement?: BannerContentPlacement;
  bannerPhotoPlacement?: BannerContentPlacement;
  bannerBackgroundPlacement?: BannerContentPlacement;
  /** Percentages relative to the image, independent of the product and photo. */
  imageFades?: import("../features/brochure/ImageFades").ImageFades;
  overlayFrame?: { x: number; y: number; width: number; height: number };
  bannerCopyPlacement?: BannerContentPlacement;
  bannerPricePlacement?: BannerContentPlacement;
  bannerDetailsPlacement?: BannerContentPlacement;
  bannerSavingsPlacement?: BannerContentPlacement;
  productBanner?: {
    layout: "image-left" | "image-right" | "image-only";
    offer?: BannerProduct;
    additionalOffers?: { offer: BannerProduct; placement?: BannerOfferPlacement }[];
    manualOffer?: boolean;
  };
  /** A decorative overlay clipped to an image banner; opacity leaves its photo intact. */
  bannerOverlay?: {
    type: "color" | "gradient" | "image";
    color?: string;
    endColor?: string;
    angle?: number;
    image?: string;
    opacity?: number;
  };
  referenceSource?: string;
  referenceRole?: "person" | "wifi" | "inverter" | "energy" | "promotion";
  shapePath?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  backgroundColor?: string;
  textVerticalAlign?: "top" | "center" | "bottom";
  padding?: number;
  fitVisiblePhoto?: boolean;
  /** The photo uses a saved placement instead of a generated frame. */
  manualPlacement?: boolean;
  /** Preserve photo geometry outside its automatic card fit. */
  allowOverflow?: boolean;
  imageFit?: "cover" | "contain";
  id: string;
  name?: string;
  color?: string;
  fade?: string;
  shadow?: boolean;
  shadowColor?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: "normal" | "italic";
  fontFamily?: string;
  letterSpacing?: number;
  wordSpacing?: number;
  whiteSpace?: "nowrap" | "pre-wrap";
  lineHeight?: number;
  textAlign?: "left" | "center" | "right" | "justify";
  text?: string;
  textRuns?: {
    text: string;
    fontScale: number;
    verticalAlign?: "baseline" | "super" | "top";
    fontWeight?: number;
    fontStyle?: "normal" | "italic";
    color?: string;
  }[];
  type?: string;
  label?: string;
  image?: string;
  x: number;
  y: number;
  width: number;
  height?: number;
  relativeTo?: string;
  usesPrimaryImage?: boolean;
  memberCode?: string;
  zIndex?: number;
  rotation?: number;
  opacity?: number;
  hidden?: boolean;
}
export interface ScreenArtwork {
  fit?: "contain" | "cover";
  fitExplicit?: boolean;
  manualBox?: boolean;
  image?: string;
  box?: Box;
  scale?: number;
  x?: number;
  y?: number;
  detectedFor?: string;
}
export interface DetailStyle {
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number | string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: string;
}
export interface BrochureColorSwatch {
  name: string;
  hex: string;
  id?: string;
  variantCode?: string;
}
export interface BrochureVariant {
  code?: string;
  color?: { name: string; hex: string };
  [key: string]: JsonValue | { name: string; hex: string } | undefined;
}
export interface Background {
  type?: string;
  color?: string;
  from?: string;
  to?: string;
  angle?: number;
  image?: string;
}
export interface CategorySavingRule {
  mode?: string;
  subcategories?: Record<string, string>;
}
export interface ReviewReply {
  id: string;
  text: string;
  authorEmail: string;
  createdAt: string;
  mention?: string | null;
  mentions?: string[];
}
