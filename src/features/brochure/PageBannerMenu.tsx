import { bannerPriceSources, withBannerPrice } from "./bannerPricing";
import React, { useRef, useState } from "react";
import type {
  Artwork,
  BannerProduct,
  BannerContentPlacement,
  Campaign,
  CampaignMutator,
  Product,
} from "../../domain/models";
import { ActionMenu } from "./ActionMenu";
import { BannerProductPicker } from "./BannerProductPicker";
import { EditorIcon } from "./EditorIcon";
import { useImagePicker } from "./ImagePickerProvider";
import {
  bannerOfferChanges,
  bannerOffers,
  bannerProductOffer,
  createPageBanner,
  createProductBanner,
  moveProductBanner,
  rememberRemovedBannerOffers,
  type PageBannerKind,
} from "./pageBanners";
import { BannerFillFields, BannerImageFields, PageBannerFields } from "./PageBannerFields";
import { LifestyleImageEditor } from "./LifestyleImageEditor";
import { ProductImageEditor } from "./ProductImageEditor";
import { Button, Field, Modal } from "./Modals";
import { confirmDialog } from "../../components/dialogs";
import { FileUpload } from "../../components/FileUpload";
import { neptunProductUrl } from "../products/productUrls";
import {
  blackCollectionHeadingInset,
  materializeBlackCollectionPageArtworks,
} from "./blackFridayDesign";
import { readBrochureImage as readImage } from "./brochureDraftImages";
import {
  defaultBannerPlacement,
  minimumBannerScale,
} from "./useBannerPlacement";
import { BannerPriceFields } from "./BannerPriceFields";
import { brochureProductName } from "./brochureCopy";
import { ProductColorFields } from "./ProductColorControls";
import { t } from "./i18n";
import "../../styles/page-banners.css";

type BannerOfferCopy = Partial<Pick<BannerProduct, "bannerDisplayName" | "hideColors" | "brochureColorSwatches">>;

export function PageBannerMenu({
  campaign,
  pageKey,
  pageKeys = [],
  catalog,
  catalogLoading,
  editingId,
  onEditBanner,
  onSelectPage,
  onUpdate,
  onToast,
}: {
  campaign: Campaign;
  pageKey: string;
  pageKeys?: string[];
  catalog?: Product[];
  catalogLoading?: boolean;
  editingId?: string;
  onEditBanner?: (id: string) => void;
  onSelectPage?: (pageKey: string) => void;
  onUpdate: (mutate: CampaignMutator) => void;
  onToast?: (message: string) => void;
}) {
  const chooseImage = useImagePicker();
  const input = useRef<HTMLInputElement>(null);
  const [localEditing, setLocalEditing] = useState("");
  const [choosingProduct, setChoosingProduct] = useState(false);
  const editing = editingId ?? localEditing;
  const setEditing = onEditBanner ?? setLocalEditing;
  const banners = (campaign.pageArtworks?.[pageKey] || []).filter(
    (artwork) => artwork.layoutRole === "banner" || artwork.productBanner,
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
  function addProductBanner(products: Product[]) {
    const [product, ...additional] = products;
    if (!product) return;
    const id = crypto.randomUUID();
    onUpdate((draft) => {
      materializeBlackCollectionPageArtworks(draft, pageKey);
      const layer = createProductBanner(draft, pageKey, id, product);
      if (additional.length && layer.productBanner) {
        layer.productBanner.additionalOffers = additional.map((offer) => ({
          offer: bannerProductOffer(offer, true),
        }));
      }
      const artworks = (draft.pageArtworks ??= {});
      (artworks[pageKey] ??= []).push(layer);
    });
    setChoosingProduct(false);
    setEditing(id);
    onToast?.(t("Banner added. Products fit below it."));
  }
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
              <b>
                {t(
                  artwork.productBanner?.offer
                    ? "Edit product banner"
                    : "Edit banner",
                )}
              </b>
              <small>{artwork.name}</small>
            </span>
          </button>
        ))}
        <button type="button" onClick={() => setChoosingProduct(true)}>
          <span className="page-banner-option">
            <EditorIcon name="plus" />
          </span>
          <span>
            <b>{t("Add product banner")}</b>
          </span>
        </button>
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
      {choosingProduct && (
        <BannerProductPicker
          campaign={campaign}
          catalog={catalog}
          catalogLoading={catalogLoading}
          onChoose={addProductBanner}
          onClose={() => setChoosingProduct(false)}
        />
      )}
      {banner && (
        <ProductBannerEditor
          key={banner.id}
          artwork={banner}
          campaign={campaign}
          patchOffer={(code, changes) =>
            onUpdate((draft) => {
              const layer = draft.pageArtworks?.[pageKey]?.find(({ id }) => id === banner.id);
              const target = layer && bannerOffers(layer).find(({ offer }) => offer.code === code)?.offer;
              if (!target) return;
              Object.assign(target, changes);
              for (const field of ["bannerDisplayName", "hideColors", "brochureColorSwatches"] as const)
                if (Object.hasOwn(changes, field) && changes[field] === undefined) delete target[field];
            })
          }
          catalog={catalog}
          catalogLoading={catalogLoading}
          change={(changes) =>
            onUpdate((draft) => {
              const layer = draft.pageArtworks?.[pageKey]?.find(
                ({ id }) => id === banner.id,
              );
              if (layer) {
                if ("productBanner" in changes)
                  rememberRemovedBannerOffers(draft, layer, { ...layer, ...changes });
                Object.assign(layer, changes);
              }
            })
          }
          close={() => setEditing("")}
          remove={async () => {
            if (
              !(await confirmDialog({
                title: t("Delete banner"),
                message: t("Remove this banner from the page?"),
                confirmLabel: t("Delete banner"),
                cancelLabel: t("Cancel"),
                danger: true,
              }))
            )
              return;
            onUpdate((draft) => {
              const layers = draft.pageArtworks?.[pageKey];
              const removed = layers?.find(({ id }) => id === banner.id);
              if (removed) rememberRemovedBannerOffers(draft, removed);
              if (layers)
                draft.pageArtworks![pageKey] = layers.filter(
                  ({ id }) => id !== banner.id,
                );
            });
            setEditing("");
          }}
          previous={pageIndex > 0 ? pageKeys[pageIndex - 1] : undefined}
          next={pageIndex >= 0 ? pageKeys[pageIndex + 1] : undefined}
          pageKey={pageKey}
          pageKeys={pageKeys}
          move={(to) => {
            onUpdate((draft) => {
              if (draft.brochureWorkflowVersion === 1)
                materializeBlackCollectionPageArtworks(draft, to);
              moveProductBanner(draft, pageKey, to, banner.id);
            });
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
  patchOffer,
  artwork,
  campaign,
  catalog,
  catalogLoading,
  change,
  close,
  remove,
  previous,
  next,
  pageKey,
  pageKeys,
  move,
}: {
  artwork: Artwork;
  campaign: Campaign;
  catalog?: Product[];
  catalogLoading?: boolean;
  change: (changes: Partial<Artwork>) => void;
  patchOffer: (code: string, changes: BannerOfferCopy) => void;
  close: () => void;
  remove: () => void;
  previous?: string;
  next?: string;
  pageKey: string;
  pageKeys: string[];
  move: (pageKey: string) => void;
}) {
  const [imageMode, setImageMode] = useState<"lifestyle" | "layout" | null>(
    null,
  );
  const [choosingProduct, setChoosingProduct] = useState(false);
  const chooseImage = useImagePicker();
  const productImageInput = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState("");
  const [editingProductPhoto, setEditingProductPhoto] = useState<string | null>(
    null,
  );
  const [panel, setPanel] = useState("");
  const [selectedOffer, setSelectedOffer] = useState<string>();
  const layerEditor = campaign.brochureWorkflowVersion === 1;
  const banner: NonNullable<Artwork["productBanner"]> =
    artwork.productBanner ?? { layout: "image-left" };
  const prices = React.useMemo(() => bannerPriceSources(campaign),
    [campaign.products, campaign.brochureRecovery, campaign.removedBannerOffers]);
  const offers = bannerOffers(artwork).map(entry => ({
    ...entry, offer: withBannerPrice(entry.offer, prices),
  }));
  const entry =
    offers.find(({ offer }) => offer.code === selectedOffer) ?? offers[0];
  const offer = entry?.offer;
  function updateOffer(value: Partial<NonNullable<typeof offer>>) {
    if (!offer) return;
    if (entry === offers[0])
      change({
        productBanner: {
          ...banner,
          offer: { ...offer, ...value },
          manualOffer: true,
        },
      });
    else
      change({
        productBanner: {
          ...banner,
          manualOffer: true,
          additionalOffers: banner.additionalOffers?.map((item) =>
            item.offer.code === offer.code
              ? { ...item, offer: { ...offer, ...value } }
              : item,
          ),
        },
      });
  }
  function updateOfferPlacement(
    placement: NonNullable<typeof entry>["placement"],
  ) {
    if (!entry) return;
    if (entry === offers[0]) change(placement ?? {});
    else
      change({
        productBanner: {
          ...banner,
          additionalOffers: banner.additionalOffers?.map((item) =>
            item.offer.code === offer?.code
              ? { ...item, placement: { ...item.placement, ...placement } }
              : item,
          ),
        },
      });
  }
  function setProductPhoto(image?: string, code?: string) {
    if (offer)
      updateOffer(
        offer.bundlePhotos && code
          ? {
              bundlePhotos: offer.bundlePhotos.map((photo) =>
                photo.code === code ? { ...photo, image } : photo,
              ),
            }
          : { image },
      );
    setImageError("");
  }
  function setBackgroundPhoto(image?: string) {
    change({
      image,
      imageFit: image ? "cover" : undefined,
      ...(offer && banner.layout === "image-only"
        ? { productBanner: { ...banner, layout: "image-left" } }
        : {}),
    });
  }
  if (choosingProduct)
    return (
      <BannerProductPicker
        campaign={campaign}
        catalog={catalog}
        catalogLoading={catalogLoading}
        selectedProducts={offers.map(({ offer }) => offer)}
        onClose={() => setChoosingProduct(false)}
        onChoose={(products) => {
          if (layerEditor)
            change(
              bannerOfferChanges(
                artwork,
                products.map((product) => {
                  const existing = offers.find(
                    ({ offer }) => offer.code === product.code,
                  );
                  return existing && !product.bundleProducts
                    ? existing
                    : { offer: bannerProductOffer(product, true) };
                }),
              ),
            );
          else
            change({
              productBanner: {
                ...banner,
                layout:
                  banner.layout === "image-only" ? "image-left" : banner.layout,
                offer: bannerProductOffer(products[0]!),
                manualOffer: true,
              },
            });
          setChoosingProduct(false);
          setImageError("");
        }}
      />
    );
  if (imageMode)
    return (
      <LifestyleImageEditor
        source={artwork.image}
        products={offers.map(({ offer }) => offer)}
        context="brochure"
        orientation="landscape"
        initialMode={layerEditor && imageMode === "lifestyle" ? "ai" : "upload"}
        title={t(
          imageMode === "layout"
            ? "Upload full banner layout"
            : "Banner lifestyle image",
        )}
        onClose={() => setImageMode(null)}
        onApply={(image) => {
          if (layerEditor && imageMode === "lifestyle") {
            setBackgroundPhoto(image);
            setImageMode(null);
            return;
          }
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
  if (editingProductPhoto && offer) {
    const photo = offer.bundlePhotos?.find(
      ({ code }) => code === editingProductPhoto,
    );
    return (
      <ProductImageEditor
        product={{ ...offer, ...photo, source: "import" }}
        catalogProduct={catalog?.find(
          ({ code }) => code === editingProductPhoto,
        )}
        readUpload={readImage}
        onClose={() => setEditingProductPhoto(null)}
        onSave={({ image, showImage }) => {
          if (showImage === false) setProductPhoto(undefined, photo?.code);
          else if (image) setProductPhoto(image, photo?.code);
        }}
      />
    );
  }
  const options = [
    ["products", "layout", "Products", true],
    ["name", "edit", "Product name", offer && banner.layout !== "image-only"],
    ["colors", "palette", "Color circles", offer && banner.layout !== "image-only"],
    ["photo", "image", "Product photos", Boolean(offer)],
    [
      "price",
      "price",
      "Prices and savings",
      offer && banner.layout !== "image-only",
    ],
    ["background", "sparkles", "Background image", artwork.type !== "text"],
    [
      "effects",
      "palette",
      "Color and gradient",
      artwork.image && artwork.type !== "text",
    ],
    ["size", "pages", "Page and size", true],
    [
      "position",
      "move",
      "Banner layer placement",
      (offer && banner.layout !== "image-only") ||
        (layerEditor && artwork.image),
    ],
    [
      "link",
      "edit",
      "Banner product link",
      artwork.image && artwork.type !== "text",
    ],
  ] as const;
  const current = options.find(
    ([key, , , enabled]) => key === panel && enabled,
  );
  if (!current)
    return (
      <Modal title={t("Banner options")} kicker={artwork.name} onClose={close}>
        <div className="np-banner-choices">
          {options.map(([key, icon, label, enabled]) =>
            enabled ? (
              <button type="button" key={key} onClick={() => setPanel(key)}>
                <EditorIcon name={icon} />
                <span>{t(label)}</span>
                <span aria-hidden="true">›</span>
              </button>
            ) : null,
          )}
        </div>
        <div className="cs-modal-actions">
          <Button onClick={remove}>
            <EditorIcon name="trash" /> {t("Delete banner")}
          </Button>
          <Button tone="primary" onClick={close}>
            {t("Done")}
          </Button>
        </div>
      </Modal>
    );
  return (
    <Modal key={panel} title={t(current[2])} onClose={close}>
      <div className="cs-product-banner-editor">
        {panel === "products" && (
          <>
            <div className="cs-actions">
              <Button tone="primary" onClick={() => setChoosingProduct(true)}>
                {t(
                  layerEditor
                    ? "Choose banner products"
                    : offer
                      ? "Change banner product"
                      : "Add product to banner",
                )}
              </Button>
              {offer && !layerEditor && (
                <span>
                  {offer.name} · {offer.code}
                </span>
              )}
            </div>
          </>
        )}
        {["products", "name", "colors", "photo", "price", "position"].includes(panel) && (
          <>
            {layerEditor && offer && (
              <div className="cs-actions">
                <Field label={t("Banner product")}>
                  <select
                    value={offer.code}
                    onChange={(event) =>
                      setSelectedOffer(event.currentTarget.value)
                    }
                  >
                    {offers.map(({ offer }) => (
                      <option value={offer.code} key={offer.code}>
                        {offer.bannerDisplayName?.trim() || offer.name}
                      </option>
                    ))}
                  </select>
                </Field>
                {panel === "products" && (
                  <>
                    <Button
                      onClick={() =>
                        updateOffer({
                          hideBannerDetails: !offer.hideBannerDetails,
                        })
                      }
                    >
                      {t(
                        offer.hideBannerDetails
                          ? "Restore banner details"
                          : "Remove banner details",
                      )}
                    </Button>
                    <Button
                      onClick={() =>
                        updateOffer({ hideBannerCopy: !offer.hideBannerCopy })
                      }
                    >
                      {t(
                        offer.hideBannerCopy
                          ? "Restore banner name and logo"
                          : "Remove banner name and logo",
                      )}
                    </Button>
                    <Button
                      onClick={() =>
                        change(
                          bannerOfferChanges(
                            artwork,
                            offers.filter((item) => item !== entry),
                          ),
                        )
                      }
                    >
                      {t("Remove product from banner")}
                    </Button>
                  </>
                )}
              </div>
            )}
          </>
        )}
        {panel === "name" && offer && (
          <>
            <Field label={t("Product name")} hint={t("Only the name in this banner will change.")}>
              <textarea
                key={offer.code}
                rows={3}
                autoFocus
                value={offer.bannerDisplayName ?? brochureProductName(offer, undefined, campaign)}
                onChange={(event) => patchOffer(offer.code, { bannerDisplayName: event.currentTarget.value })}
                onBlur={(event) => {
                  if (!event.currentTarget.value.trim()) patchOffer(offer.code, { bannerDisplayName: undefined });
                }}
              />
            </Field>
            <div className="cs-actions">
              <Button disabled={offer.bannerDisplayName == null}
                onClick={() => patchOffer(offer.code, { bannerDisplayName: undefined })}>
                {t("Restore original name")}
              </Button>
              {offer.hideBannerCopy && (
                <Button onClick={() => updateOffer({ hideBannerCopy: false })}>
                  {t("Restore banner name and logo")}
                </Button>
              )}
            </div>
          </>
        )}
        {panel === "colors" && offer && (
          <ProductColorFields key={offer.code} product={offer}
            onChange={(changes) => patchOffer(offer.code, changes)} />
        )}
        {panel === "size" && (
          <>
            {layerEditor && (
              <Field label={t("Move banner to page")}>
                <select
                  value={pageKey}
                  onChange={(event) => move(event.currentTarget.value)}
                >
                  {pageKeys.map((key, index) => (
                    <option key={key} value={key}>
                      {key === "cover"
                        ? t("Cover")
                        : `${t("Page")} ${index + 1}`}
                    </option>
                  ))}
                  {!pageKeys.includes(pageKey) && (
                    <option value={pageKey}>{t("Current page")}</option>
                  )}
                </select>
              </Field>
            )}
          </>
        )}
        {panel === "price" && offer && (
          <BannerPriceFields key={offer.code} campaign={campaign} offer={offer} update={updateOffer} />
        )}
        {panel === "background" && (
          <>
            {artwork.image && <BannerImageFields artwork={artwork} onChange={change} />}
            <BannerFillFields artwork={artwork} onChange={change} />
            {layerEditor && artwork.type !== "text" && (
              <>
                <div className="cs-actions">
                  <FileUpload
                    accept="image/*"
                    aria-label={t(
                      artwork.image
                        ? "Replace background image"
                        : "Upload background image",
                    )}
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      if (
                        !file.type.startsWith("image/") ||
                        file.size > 12 * 1024 * 1024
                      )
                        throw new Error(t("Choose an image under 12 MB."));
                      setBackgroundPhoto(await readImage(file));
                    }}
                  >
                    {t(
                      artwork.image
                        ? "Replace background image"
                        : "Upload background image",
                    )}
                  </FileUpload>
                  {artwork.image && (
                    <Button onClick={() => setBackgroundPhoto()}>
                      {t("Remove background image")}
                    </Button>
                  )}
                  <Button onClick={() => setImageMode("lifestyle")}>
                    {t("Generate banner background with AI")}
                  </Button>
                </div>
                <details className="cs-banner-placement-controls">
                  <summary>{t("Banner artwork options")}</summary>
                  {chooseImage && (
                    <Button
                      onClick={() =>
                        chooseImage({
                          source: artwork.image,
                          title: t("Banner background"),
                          kind: "image",
                          onSelect: setBackgroundPhoto,
                        })
                      }
                    >
                      {t("Choose saved background image")}
                    </Button>
                  )}
                  <Button onClick={() => setImageMode("layout")}>
                    {t("Upload full banner layout")}
                  </Button>
                </details>
              </>
            )}
          </>
        )}
        {(panel === "photo" || (!layerEditor && panel === "background")) && (
          <>
            {(!layerEditor || offer) && (
              <div className="cs-actions">
                {panel === "background" && (
                  <>
                    {!layerEditor && artwork.type !== "text" && (
                      <>
                        {artwork.image && chooseImage && (
                          <Button
                            onClick={() =>
                              chooseImage({
                                source: artwork.image,
                                title: t("Manage image"),
                                kind: "image",
                                onSelect: (image) => change({ image }),
                              })
                            }
                          >
                            {t("Manage image")}
                          </Button>
                        )}
                        <Button onClick={() => setImageMode("lifestyle")}>
                          {t("Upload or generate lifestyle image")}
                        </Button>
                        <Button onClick={() => setImageMode("layout")}>
                          {t("Upload full banner layout")}
                        </Button>
                      </>
                    )}
                  </>
                )}
                {panel === "photo" && (
                  <>
                    {offer &&
                      (layerEditor ? (
                        (offer.bundlePhotos ?? [offer]).map((photo) => (
                          <Button
                            key={photo.code}
                            onClick={() => setEditingProductPhoto(photo.code)}
                          >
                            {t("Edit banner product photo")}
                            {offer.bundlePhotos ? ` · ${photo.name}` : ""}
                          </Button>
                        ))
                      ) : (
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
                      ))}
                  </>
                )}
              </div>
            )}
          </>
        )}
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
        {panel === "position" && (
          <>
            {((offer && banner.layout !== "image-only") ||
              (layerEditor && artwork.image)) && (
              <details open className="cs-banner-placement-controls">
                <summary>
                  {t(
                    layerEditor
                      ? "Banner layer placement"
                      : "Banner product placement",
                  )}
                </summary>
                {layerEditor && artwork.image && (
                  <BannerPositionFields
                    label={t("Banner background")}
                    value={artwork.bannerBackgroundPlacement}
                    change={(value) =>
                      change({ bannerBackgroundPlacement: value })
                    }
                  />
                )}
                {offer && banner.layout !== "image-only" && (
                  <>
                    <BannerPositionFields
                      label={t("Banner product group")}
                      value={entry?.placement?.bannerOfferPlacement}
                      change={(value) =>
                        updateOfferPlacement({ bannerOfferPlacement: value })
                      }
                    />
                    {(offer.image ||
                      offer.bundlePhotos?.some(({ image }) => image)) && (
                      <BannerPositionFields
                        label={t("Banner product photo")}
                        value={entry?.placement?.bannerPhotoPlacement}
                        change={(value) =>
                          updateOfferPlacement({ bannerPhotoPlacement: value })
                        }
                      />
                    )}
                    {layerEditor &&
                      (
                        [
                          ["bannerCopyPlacement", "Product name and brand"],
                          ["bannerPricePlacement", "Banner price"],
                          ["bannerDetailsPlacement", "Product details"],
                          ["bannerSavingsPlacement", "Savings badge"],
                        ] as const
                      )
                        .filter(
                          ([key]) =>
                            !(
                              key === "bannerCopyPlacement" &&
                              offer.hideBannerCopy
                            ) &&
                            !(
                              key === "bannerDetailsPlacement" &&
                              offer.hideBannerDetails
                            ),
                        )
                        .map(([key, label]) => (
                          <BannerPositionFields
                            key={key}
                            label={t(label)}
                            value={entry?.placement?.[key]}
                            change={(value) =>
                              updateOfferPlacement({ [key]: value })
                            }
                          />
                        ))}
                  </>
                )}
              </details>
            )}
          </>
        )}
        {panel === "size" && (
          <>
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
          </>
        )}
        {panel === "link" && (
          <>
            {artwork.image && artwork.type !== "text" && (
              <>
                <Field label={t("Banner product link")}>
                  <input
                    key={artwork.bannerProductLink?.url}
                    type="url"
                    defaultValue={artwork.bannerProductLink?.url ?? ""}
                    onInput={(event) =>
                      event.currentTarget.setCustomValidity("")
                    }
                    onBlur={(event) => {
                      const input = event.currentTarget;
                      const url = neptunProductUrl(input.value);
                      if (input.value.trim() && !url) {
                        input.setCustomValidity(
                          t("Enter a valid Neptun product link."),
                        );
                        input.reportValidity();
                        return;
                      }
                      if (url !== (artwork.bannerProductLink?.url ?? null)) {
                        change({
                          bannerProductLink: url
                            ? { ...artwork.bannerProductLink, url }
                            : undefined,
                        });
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") event.currentTarget.blur();
                    }}
                  />
                </Field>
                {artwork.bannerProductLink && (
                  <Field label={t("Clickable area")}>
                    <select
                      value={artwork.bannerProductLink.area ?? "whole"}
                      onChange={(event) =>
                        change({
                          bannerProductLink: {
                            url: artwork.bannerProductLink!.url,
                            area:
                              event.target.value === "right"
                                ? "right"
                                : "whole",
                          },
                        })
                      }
                    >
                      <option value="whole">{t("Whole banner")}</option>
                      <option value="right">
                        {t("Right side of the banner")}
                      </option>
                    </select>
                  </Field>
                )}
              </>
            )}
          </>
        )}
        {panel === "effects" && artwork.image && (
          <BannerImageFields artwork={artwork} onChange={change} />
        )}
        {panel === "size" && (
          <>
            {!layerEditor && (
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
            )}
          </>
        )}
      </div>
      <div className="cs-modal-actions">
        {panel === "products" && !layerEditor && offer && (
          <Button
            onClick={() =>
              change({
                productBanner: {
                  ...banner,
                  offer: undefined,
                  manualOffer: true,
                },
              })
            }
          >
            {t("Remove product from banner")}
          </Button>
        )}
        <Button onClick={() => setPanel("")}>← {t("Banner options")}</Button>
        <Button tone="primary" onClick={close}>
          {t("Done")}
        </Button>
      </div>
    </Modal>
  );
}

function BannerPositionFields({
  label,
  value,
  change,
}: {
  label: string;
  value?: BannerContentPlacement;
  change: (placement?: BannerContentPlacement) => void;
}) {
  const placement = value ?? defaultBannerPlacement;
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="cs-banner-placement-fields">
        {(
          [
            ["x", "Horizontal offset (%)"],
            ["y", "Vertical offset (%)"],
            ["scale", "Size (%)"],
          ] as const
        ).map(([axis, title]) => {
          const multiplier = axis === "scale" ? 100 : 1;
          const displayed = Number((placement[axis] * multiplier).toFixed(2));
          return (
            <Field key={axis} label={t(title)}>
              <input
                key={displayed}
                type="number"
                step="any"
                min={axis === "scale" ? minimumBannerScale * 100 : undefined}
                defaultValue={displayed}
                onBlur={(event) => {
                  const input = event.currentTarget;
                  const next = input.valueAsNumber;
                  if (!Number.isFinite(next) || !input.validity.valid)
                    input.value = String(displayed);
                  else if (next !== displayed)
                    change({ ...placement, [axis]: next / multiplier });
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
              />
            </Field>
          );
        })}
      </div>
      {value && (
        <Button onClick={() => change()}>{t("Reset position and size")}</Button>
      )}
    </fieldset>
  );
}
