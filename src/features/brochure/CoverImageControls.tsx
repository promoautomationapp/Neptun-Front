import { LifestyleImageEditor } from "./LifestyleImageEditor";
import { coverProducts } from "./campaignPages";
import { t } from "./i18n";
import type { Artwork, Campaign, CampaignMutator } from "../../domain/models";
import {
  driloninCoverPhoto,
  monthlyCoverPhotoTemplate,
} from "./driloninPresets";
import { COVER_PHOTO_FADE } from "./CoverPhotoFades";
import { pageBackgroundFill } from "./pageBackground";
import {
  isFeaturedCoverProduct,
  makeCoverImageLayer,
} from "./coverPresentation";
import { EditorIcon } from "./EditorIcon";
import { resolveAsset } from "../../api/client";
import "../../styles/cover-image-control.css";

function coverPhotoLayer(campaign: Campaign) {
  return (
    driloninCoverPhoto(campaign) ||
    campaign.pageArtworks?.cover?.find((item) => item.id === "cover-lifestyle")
  );
}

function coverPhotoSource(campaign: Campaign) {
  const layer = coverPhotoLayer(campaign);
  if (layer) return layer.hidden ? "" : layer.image || "";
  if (campaign.brochureReferenceDesign === "drilonin-shtator") return "";
  return campaign.coverImage || campaign.coverBackgroundImage || "";
}

export function CoverImageControls({
  campaign,
  onOpen,
}: {
  campaign: Campaign;
  onOpen: () => void;
}) {
  const source = coverPhotoSource(campaign);
  return (
    <button
      type="button"
      className="cs-cover-image-open"
      aria-label={t("Cover image")}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className="cs-cover-image-open-media" aria-hidden="true">
        {source ? (
          <img src={resolveAsset(source)} alt="" draggable={false} />
        ) : (
          <EditorIcon name="image" />
        )}
      </span>
      <span className="cs-cover-image-open-copy">
        <span>{t("Cover image")}</span>
        <small>
          {t(source ? "Replace or refine image" : "Upload or create image")}
        </small>
      </span>
      <svg
        className="cs-cover-image-open-arrow"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m9 5 7 7-7 7" />
      </svg>
    </button>
  );
}

export function CoverImageEditor({
  campaign,
  onUpdate,
  onClose,
}: {
  campaign: Campaign;
  onUpdate: (mutate: CampaignMutator) => void;
  onClose: () => void;
}) {
  const monthly = campaign.brochureReferenceDesign === "drilonin-shtator";
  const products = coverProducts(campaign);
  const featuredProduct = products.find((product, index) =>
    isFeaturedCoverProduct(campaign, product.code, index, products.length),
  );
  const layer = coverPhotoLayer(campaign);
  function apply(image: string, fadeCover?: boolean, overlay?: Pick<Artwork, "bannerOverlay" | "overlayFrame" | "imageFades">) {
    onUpdate((draft) => {
      const previous = coverPhotoLayer(draft);
      if (previous) {
        Object.assign(previous, overlay);
        previous.image = image;
        previous.hidden = false;
        if (monthly) {
          if (fadeCover) previous.fade = COVER_PHOTO_FADE;
          else delete previous.fade;
        }
        return;
      }
      if (monthly) {
        draft.pageArtworks ||= {};
        draft.pageArtworks.cover ||= [];
        draft.pageArtworks.cover.push({
          ...monthlyCoverPhotoTemplate(),
          ...overlay,
          image,
          hidden: false,
          ...(fadeCover ? { fade: COVER_PHOTO_FADE } : {}),
        });
        return;
      }
      const layerId = "cover-lifestyle";
      draft.coverImage = image;
      makeCoverImageLayer(draft, layerId);
      const item = draft.pageArtworks?.cover?.find(
        (item) => item.id === layerId,
      );
      if (item)
        Object.assign(
          item,
          overlay,
          draft.showCoverBand === true
            ? { x: 0, y: 0, width: 100, height: 49, imageFit: "cover" }
            : { x: 4, y: 17, width: 92, height: 46, imageFit: "contain" },
        );
    });
  }
  return (
    <LifestyleImageEditor
      context="brochure"
      coverOverlay={{ bannerOverlay: layer?.bannerOverlay, overlayFrame: layer?.overlayFrame, imageFades: layer?.imageFades }}
      source={coverPhotoSource(campaign)}
      products={
        monthly
          ? featuredProduct
            ? [featuredProduct]
            : products.slice(0, 1)
          : products
      }
      orientation={monthly ? "landscape" : undefined}
      coverBackground={
        monthly ? pageBackgroundFill(campaign, "cover") : undefined
      }
      initialCoverFade={
        monthly
          ? coverPhotoLayer(campaign)?.fade === COVER_PHOTO_FADE
          : undefined
      }
      onApply={apply}
      onClose={onClose}
    />
  );
}
