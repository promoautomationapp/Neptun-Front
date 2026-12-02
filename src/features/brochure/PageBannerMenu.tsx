import React, { useRef, useState } from "react";
import type { Artwork, Campaign, CampaignMutator } from "../../domain/models";
import { ActionMenu } from "./ActionMenu";
import { EditorIcon } from "./EditorIcon";
import { useImagePicker } from "./ImagePickerProvider";
import {
  createPageBanner,
  moveProductBanner,
  type PageBannerKind,
} from "./pageBanners";
import { BannerImageFields, PageBannerFields } from "./PageBannerFields";
import { LifestyleImageEditor } from "./LifestyleImageEditor";
import { Button, Field, Modal } from "./Modals";
import { confirmDialog } from "../../components/dialogs";
import {
  blackCollectionHeadingInset,
  materializeBlackCollectionPageArtworks,
} from "./blackFridayDesign";
import { readBrochureImage as readImage } from "./brochureDraftImages";
import { t } from "./i18n";
import "../../styles/page-banners.css";

export function PageBannerMenu({
  campaign,
  pageKey,
  pageKeys = [],
  onSelectPage,
  onUpdate,
  onToast,
}: {
  campaign: Campaign;
  pageKey: string;
  pageKeys?: string[];
  onSelectPage?: (pageKey: string) => void;
  onUpdate: (mutate: CampaignMutator) => void;
  onToast?: (message: string) => void;
}) {
  const chooseImage = useImagePicker();
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState("");
  const banners = (campaign.pageArtworks?.[pageKey] || []).filter(
    (artwork) => artwork.productBanner,
  );
  const banner = banners.find((artwork) => artwork.id === editing);
  const pageIndex = pageKeys.indexOf(pageKey);
  const add = (kind: PageBannerKind, image?: string, name?: string) => {
    onUpdate((draft) => {
      materializeBlackCollectionPageArtworks(draft, pageKey);
      draft.pageArtworks ||= {};
      draft.pageArtworks[pageKey] ||= [];
      const banner = createPageBanner(kind, draft, pageKey, {
        id: crypto.randomUUID(),
        text: kind === "image" ? undefined : t("Your banner message"),
        image,
        name: name || t(kind === "image" ? "Image banner" : "Page banner"),
      });
      banner.y = Math.max(
        banner.y,
        blackCollectionHeadingInset(draft, pageKey),
      );
      draft.pageArtworks[pageKey].push(banner);
    });
    onToast?.(t("Banner added. Products fit below it."));
  };
  const image = () => {
    if (chooseImage)
      chooseImage({
        title: t("Image banner"),
        kind: "image",
        onSelect: (source) => add("image", source),
      });
    else input.current?.click();
  };
  return (
    <>
      <ActionMenu
        label={
          <>
            <EditorIcon name="layout" />
            {t("Banner")}
          </>
        }
        triggerLabel={t("Add page banner")}
        className="cs-canvas-banner-menu"
        portal
        portalClassName="cs-page-banner-menu"
      >
        {banners.map((artwork) => (
          <button
            type="button"
            key={artwork.id}
            onClick={() => setEditing(artwork.id)}
          >
            <span className="page-banner-option">
              <EditorIcon name="edit" />
            </span>
            <span>
              <b>{t("Edit product banner")}</b>
              <small>{artwork.name}</small>
            </span>
          </button>
        ))}
        <button type="button" onClick={() => add("color")}>
          <span className="page-banner-option color">Aa</span>
          <span>
            <b>{t("Colored banner")}</b>
            <small>{t("Orange with white text. Change any color.")}</small>
          </span>
        </button>
        <button type="button" onClick={() => add("text")}>
          <span className="page-banner-option text">Aa</span>
          <span>
            <b>{t("Text banner")}</b>
            <small>{t("Text with a transparent background.")}</small>
          </span>
        </button>
        <button type="button" onClick={image}>
          <span className="page-banner-option image">
            <EditorIcon name="image" />
          </span>
          <span>
            <b>{t("Image banner")}</b>
            <small>{t("An image above the products, one row high.")}</small>
          </span>
        </button>
      </ActionMenu>
      {banner?.productBanner && (
        <ProductBannerEditor
          key={banner.id}
          artwork={banner}
          change={(changes) =>
            onUpdate((draft) => {
              const layer = draft.pageArtworks?.[pageKey]?.find(
                ({ id }) => id === banner.id,
              );
              if (layer) Object.assign(layer, changes);
            })
          }
          close={() => setEditing("")}
          remove={async () => {
            if (!(await confirmDialog({
              title: t("Delete banner"),
              message: t("Remove this banner from the page?"),
              confirmLabel: t("Delete banner"),
              cancelLabel: t("Cancel"),
              danger: true,
            }))) return;
            onUpdate((draft) => {
              const layers = draft.pageArtworks?.[pageKey];
              if (layers)
                draft.pageArtworks![pageKey] = layers.filter(
                  ({ id }) => id !== banner.id,
                );
            });
            setEditing("");
          }}
          previous={pageIndex > 0 ? pageKeys[pageIndex - 1] : undefined}
          next={pageIndex >= 0 ? pageKeys[pageIndex + 1] : undefined}
          move={(to) => {
            onUpdate((draft) =>
              moveProductBanner(draft, pageKey, to, banner.id),
            );
            setEditing("");
            onSelectPage?.(to);
          }}
        />
      )}
      <input
        ref={input}
        hidden
        type="file"
        accept="image/*"
        aria-label={t("Upload banner image")}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) {
            onToast?.(t("Choose an image under 12 MB."));
            return;
          }
          try {
            add("image", await readImage(file), file.name);
          } catch {
            onToast?.(t("Could not read this image."));
          }
        }}
      />
    </>
  );
}

function ProductBannerEditor({
  artwork,
  change,
  close,
  remove,
  previous,
  next,
  move,
}: {
  artwork: Artwork;
  change: (changes: Partial<Artwork>) => void;
  close: () => void;
  remove: () => void;
  previous?: string;
  next?: string;
  move: (pageKey: string) => void;
}) {
  const [imageMode, setImageMode] = useState<"lifestyle" | "layout" | null>(
    null,
  );
  const chooseImage = useImagePicker();
  const productImageInput = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState("");
  const banner = artwork.productBanner!;
  const offer = banner.offer;
  function setProductPhoto(image: string) {
    if (offer)
      change({ productBanner: { ...banner, offer: { ...offer, image } } });
    setImageError("");
  }
  if (imageMode)
    return (
      <LifestyleImageEditor
        source={artwork.image}
        products={offer ? [offer] : []}
        context="brochure"
        orientation="landscape"
        title={t(
          imageMode === "layout"
            ? "Upload full banner layout"
            : "Banner lifestyle image",
        )}
        onClose={() => setImageMode(null)}
        onApply={(image) => {
          change({
            image,
            imageFit: imageMode === "layout" ? "contain" : "cover",
            productBanner: {
              ...banner,
              layout:
                imageMode === "layout"
                  ? "image-only"
                  : banner.layout === "image-right"
                    ? "image-right"
                    : "image-left",
            },
          });
          setImageMode(null);
        }}
      />
    );
  return (
    <Modal
      title={t("Edit product banner")}
      kicker={artwork.name}
      onClose={close}
    >
      <div className="cs-product-banner-editor">
        <div className="cs-actions">
          <Button onClick={() => setImageMode("lifestyle")}>
            {t("Upload or generate lifestyle image")}
          </Button>
          <Button onClick={() => setImageMode("layout")}>
            {t("Upload full banner layout")}
          </Button>
          {offer && (
            <Button
              onClick={() =>
                chooseImage
                  ? chooseImage({
                      source: offer.image,
                      title: t("Change banner product photo"),
                      kind: "image",
                      onSelect: setProductPhoto,
                    })
                  : productImageInput.current?.click()
              }
            >
              {t("Change banner product photo")}
            </Button>
          )}
        </div>
        <input
          ref={productImageInput}
          hidden
          type="file"
          accept="image/*"
          aria-label={t("Change banner product photo")}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (
              !file.type.startsWith("image/") ||
              file.size > 12 * 1024 * 1024
            ) {
              setImageError(t("Choose an image under 12 MB."));
              return;
            }
            try {
              setProductPhoto(await readImage(file));
            } catch {
              setImageError(t("Could not read this image."));
            }
          }}
        />
        {imageError && <small role="alert">{imageError}</small>}
        {offer && artwork.image && (
          <Field label={t("Banner layout")}>
            <select
              value={banner.layout}
              onChange={(event) => {
                const layout = event.currentTarget
                  .value as typeof banner.layout;
                change({
                  imageFit: layout === "image-only" ? "contain" : "cover",
                  productBanner: { ...banner, layout },
                });
              }}
            >
              <option value="image-left">{t("Image on the left")}</option>
              <option value="image-right">{t("Image on the right")}</option>
              <option value="image-only">{t("Image only")}</option>
            </select>
          </Field>
        )}
        <PageBannerFields artwork={artwork} onChange={change} />
        {artwork.image && (
          <BannerImageFields artwork={artwork} onChange={change} />
        )}
        <div className="cs-actions">
          <Button
            disabled={!previous}
            onClick={() => previous && move(previous)}
          >
            {t("Move banner to previous page")}
          </Button>
          <Button disabled={!next} onClick={() => next && move(next)}>
            {t("Move banner to next page")}
          </Button>
        </div>
      </div>
      <div className="cs-modal-actions">
        {offer && (
          <Button
            onClick={() =>
              change({ productBanner: { ...banner, offer: undefined } })
            }
          >
            {t("Remove product from banner")}
          </Button>
        )}
        <Button onClick={remove}><EditorIcon name="trash" /> {t("Delete banner")}</Button>
        <Button tone="primary" onClick={close}>
          {t("Done")}
        </Button>
      </div>
    </Modal>
  );
}
