import {
  CornerHandles,
  resizeFromCorner,
  type ResizeCorner,
} from "./resizeCorners";
import { readBrochureImage as readImage } from "./brochureDraftImages";
import React, { useEffect, useRef, useState } from "react";
import type { Artwork, Campaign } from "../../domain/models";
import "../../styles/page-layers.css";
import { t } from "./i18n";
import { EditorIcon } from "./EditorIcon";
import { useImagePicker } from "./ImagePickerProvider";
import { PageTextToolbar } from "./PageTextToolbar";
import { isDriloninArtwork, MONTHLY_COVER_MESSAGE_ID } from "./driloninPresets";
import { COVER_PHOTO_FADE, CoverPhotoFades } from "./CoverPhotoFades";
import { artworkTextColor } from "./pageAppearance";
import { preferredTextFonts, textFontCss } from "./textFonts";
import { BannerImage, ImageOverlay, PageBannerFields } from "./PageBannerFields";
import { productBannerHasContent } from "./pageBanners";
import { artworkRotationTarget } from "./brochureRotation";
import { COVER_BACKGROUND_LAYER_ID, coverBackgroundLayer } from "./coverBackgroundLayer";
import "../../styles/page-banners.css";

// An offer and its background have separate page-level stacking contexts.
export const BannerBackgroundTarget = React.createContext<HTMLDivElement | null>(null);
export const EditCoverPhoto = React.createContext<(() => void) | undefined>(undefined);
export const EditPageBanner = React.createContext<
  ((id: string) => void) | undefined
>(undefined);
export const EditCoverBackgroundLayer = React.createContext<
  ((placement: Pick<Artwork, "x" | "y" | "width" | "height">) => void) | undefined
>(undefined);

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export interface PageArtworkLayer extends Artwork {
  color?: string;
  fade?: string;
  shadow?: boolean;
  shadowColor?: string;
  fontSize?: number;
  text?: string;
  name?: string;
}
export interface PageArtworkProps {
  campaign: Partial<Campaign>;
  pageKey: string | number;
  onChange?: (id: string, artwork: PageArtworkLayer) => void;
  onRemove?: (id: string) => void;
  renderProductBanner?: (artwork: Artwork, change?: (changes: Partial<Artwork>) => void) => React.ReactNode;
}
interface ArtworkGesture {
  kind: "move" | "resize";
  corner?: ResizeCorner;
  renderedHeight: number;
  x: number;
  y: number;
  page: DOMRect;
  original: PageArtworkLayer;
  next: PageArtworkLayer;
}

export function PageArtwork({
  campaign,
  pageKey,
  onChange,
  onRemove,
  renderProductBanner,
}: PageArtworkProps) {
  const artworks = campaign.pageArtworks?.[pageKey] || [];
  const [selectedId, setSelectedId] = useState("");
  const layers = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const clear = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest(".studio-color-popover,[data-page-text-toolbar]")
      )
        return;
      if (!layers.current?.contains(event.target as Node)) setSelectedId("");
    };
    document.addEventListener("pointerdown", clear);
    return () => document.removeEventListener("pointerdown", clear);
  }, []);
  return (
    <div
      ref={layers}
      className={`brochure-floating-artworks ${onChange ? "editable" : ""}`}
      aria-label={t("Page artwork")}
    >
      {artworks
        .filter(
          (artwork) =>
            artwork.id !== COVER_BACKGROUND_LAYER_ID &&
            !artwork.hidden &&
            (!artwork.productBanner || productBannerHasContent(artwork)) &&
            (artwork.id !== MONTHLY_COVER_MESSAGE_ID ||
              onChange ||
              Boolean(artwork.text?.trim())),
        )
        .map((artwork) => (
          <ArtworkItem
            key={artwork.id}
            artwork={artwork}
            pageLayers={artworks}
            preferredFonts={preferredTextFonts(
              campaign.brochureReferenceDesign === "black-friday"
                ? "neptun-black-friday"
                : campaign.brochurePresetId,
            )}
            resolveColor={(value) =>
              isDriloninArtwork(artwork) && value
                ? value
                : artworkTextColor(campaign, pageKey, value)
            }
            onChange={onChange}
            onRemove={onRemove}
            renderProductBanner={renderProductBanner}
            layeredBanner={campaign.brochureWorkflowVersion === 1}
            selected={selectedId === artwork.id}
            onSelect={() => setSelectedId(artwork.id)}
          />
        ))}
    </div>
  );
}

export function CoverBackgroundArtwork({ campaign }: { campaign: Campaign }) {
  const onChange = React.useContext(EditCoverBackgroundLayer);
  const artwork = coverBackgroundLayer(campaign);
  if (!artwork?.image || artwork.hidden) return null;
  return (
    <ArtworkItem
      artwork={artwork}
      preferredFonts={[]}
      resolveColor={() => ""}
      selected={Boolean(onChange)}
      onSelect={() => {}}
      onChange={onChange && ((_id, { x, y, width, height }) => onChange({ x, y, width, height }))}
    />
  );
}

function PageImage({ artwork }: { artwork: Artwork }) {
  const image = (
    <>
    <img
      src={artwork.image}
      style={
        artwork.height != null
          ? {
              width: "100%",
              height: "100%",
              objectFit: artwork.imageFit || "cover",
            }
          : undefined
      }
      alt={artwork.name || "Page artwork"}
      draggable={false}
    />
    {(artwork.bannerOverlay || artwork.imageFades) && <span className="np-cover-overlay-clip"><ImageOverlay artwork={artwork} /></span>}
    </>
  );
  return artwork.fade === COVER_PHOTO_FADE ? (
    <CoverPhotoFades>{image}</CoverPhotoFades>
  ) : (
    image
  );
}

function ArtworkItem({
  artwork,
  pageLayers = [],
  preferredFonts,
  resolveColor,
  onChange,
  onRemove,
  renderProductBanner,
  layeredBanner = false,
  selected,
  onSelect,
}: {
  artwork: PageArtworkLayer;
  pageLayers?: Artwork[];
  preferredFonts: readonly string[];
  resolveColor: (value?: string) => string;
  onChange?: PageArtworkProps["onChange"];
  onRemove?: PageArtworkProps["onRemove"];
  renderProductBanner?: PageArtworkProps["renderProductBanner"];
  layeredBanner?: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const [position, setPosition] = useState(artwork);
  const slantBoldFace = position.fontStyle === "italic" &&
    position.fontWeight === 700 &&
    (position.fontFamily === "Gotham" || position.fontFamily === "Cera Pro");
  const currentPosition = useRef(artwork);
  const upload = useRef<HTMLInputElement>(null);
  const chooseImage = useImagePicker();
  const openBanner = React.useContext(EditPageBanner);
  const openCoverPhoto = React.useContext(EditCoverPhoto);
  const editCover = (artwork.id === "cover-lifestyle" || /^drilonin-.*-cover-photo$/.test(artwork.id)) ? openCoverPhoto : undefined;
  const text = useRef<HTMLParagraphElement>(null);
  const [textRevision, setTextRevision] = useState(0);
  const isText = artwork.type === "text";
  const isBanner = artwork.layoutRole === "banner";
  // A separate photo banner can overlap an offer when moved or enlarged.
  // Keep it between the page background (-1) and the product grid (1),
  // including while selected. Selection must not change the printed order.
  const imageBanner = (isBanner || Boolean(position.productBanner)) && (position.type === "image" || (!position.type && !!position.image));
  const backgroundBanner = imageBanner &&
    (!position.productBanner?.offer || position.productBanner.layout === "image-only");
  const separateBackground = layeredBanner && imageBanner && !backgroundBanner && Boolean(renderProductBanner);
  const [backgroundTarget, setBackgroundTarget] = useState<HTMLDivElement | null>(null);
  const isCoverBackground = artwork.id === COVER_BACKGROUND_LAYER_ID;
  const editBanner = isBanner || artwork.productBanner ? openBanner : undefined;
  const bannerButtonLabel = t(
    artwork.productBanner?.offer ? "Edit product banner" : "Edit banner",
  );
  const hasTextOffer = isText && Boolean(
    position.productBanner?.offer && position.productBanner.layout !== "image-only" && renderProductBanner,
  );
  const isShape = artwork.type === "shape";
  const isImage = !isText && !isShape && artwork.type !== "overlay";
  const [error, setError] = useState("");
  async function replace(file?: File) {
    if (!file || !onChange) return;
    if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) {
      setError(t("Choose an image under 12 MB."));
      return;
    }
    try {
      change({ image: await readImage(file) });
      setError("");
    } catch {
      setError(t("Could not read this image."));
    }
  }
  function manageImage(title = t("Manage image")) {
    if (!onChange || !isImage) return;
    if (chooseImage) {
      chooseImage({
        source: currentPosition.current.image,
        title,
        kind: "image",
        onSelect: (image) => {
          change({ image });
          setError("");
        },
      });
    } else upload.current?.click();
  }
  const gesture = useRef<ArtworkGesture | null>(null);
  useEffect(() => {
    currentPosition.current = artwork;
    setPosition(artwork);
  }, [artwork]);
  function change(changes: Partial<PageArtworkLayer>) {
    const next = { ...currentPosition.current, ...changes };
    currentPosition.current = next;
    setPosition(next);
    onChange?.(artwork.id, next);
  }
  function saveText(element: HTMLElement) {
    const next = element.textContent || "";
    if (next !== (currentPosition.current.text || ""))
      change({ text: next, textRuns: undefined });
  }
  function insertPlainText(element: HTMLElement, value: string) {
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (range && element.contains(range.commonAncestorContainer)) {
      range.deleteContents();
      const inserted = document.createTextNode(value);
      range.insertNode(inserted);
      range.setStartAfter(inserted);
      range.collapse(true);
      selection?.removeAllRanges();
      selection?.addRange(range);
    } else element.textContent += value;
  }
  function start(
    event:
      | React.PointerEvent<HTMLDivElement>
      | React.PointerEvent<HTMLButtonElement>,
    kind: "move" | "resize",
  ) {
    if (!onChange || event.button !== 0) return;
    onSelect();
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const pageElement =
      event.currentTarget.closest(".bf-product-frame, .brochure-page") ||
      text.current?.closest(".bf-product-frame, .brochure-page");
    if (!pageElement) return;
    const page = pageElement.getBoundingClientRect();
    event.currentTarget
      .closest(".cs-page-preview")
      ?.classList.add("dragging-guides");
    gesture.current = {
      kind,
      corner: (event.currentTarget.dataset.resizeCorner ||
        "bottom-right") as ResizeCorner,
      renderedHeight:
        ((event.currentTarget
          .closest(".brochure-floating-artwork")
          ?.getBoundingClientRect().height || page.height * 0.35) /
          page.height) *
        100,
      x: event.clientX,
      y: event.clientY,
      page,
      original: currentPosition.current,
      next: currentPosition.current,
    };
  }
  function move(event: { clientX: number; clientY: number }) {
    const action = gesture.current;
    if (!action) return;
    const dx = ((event.clientX - action.x) / action.page.width) * 100;
    const dy = ((event.clientY - action.y) / action.page.height) * 100;
    action.next =
      action.kind === "move"
        ? {
            ...action.original,
            x: action.original.x + dx,
            y: action.original.y + dy,
          }
        : (() => {
            const angle = isCoverBackground ? ((action.original.rotation || 0) * Math.PI) / 180 : 0;
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const aspect = action.page.width / action.page.height;
            const height = action.original.height ?? action.renderedHeight;
            const next = resizeFromCorner(
              {
                x: action.original.x,
                y: action.original.y,
                width: action.original.width,
                height,
              },
              dx * cos + (dy * sin) / aspect,
              dy * cos - dx * sin * aspect,
              action.corner,
              {
                minWidth: 3,
                minHeight: 2,
                maxWidth: isCoverBackground ? Infinity : 100,
                maxHeight: isBanner
                  ? Math.max(2, 100 - action.original.y)
                  : isCoverBackground ? Infinity : 100,
                lockAspect:
                  (isText && !isBanner) ||
                  (action.original.height == null &&
                    artwork.type !== "overlay" &&
                    !isShape),
              },
            );
            // Rotate the center displacement so the opposite corner stays anchored.
            const centerX = next.x - action.original.x + (next.width - action.original.width) / 2;
            const centerY = next.y - action.original.y + (next.height - height) / 2;
            return {
              ...action.original,
              x: next.x + centerX * (cos - 1) - (centerY * sin) / aspect,
              y: next.y + centerY * (cos - 1) + centerX * sin * aspect,
              width: next.width,
              ...(isText && !isBanner
                ? {
                    fontSize: clamp(
                      ((action.original.fontSize || 4) * next.width) /
                        action.original.width,
                      0.5,
                      30,
                    ),
                  }
                : {}),
              ...(action.original.height != null || artwork.type === "overlay"
                ? { height: next.height }
                : {}),
            };
          })();
    if (isBanner) {
      action.next.x = clamp(action.next.x, 0, 100);
      action.next.y = clamp(action.next.y, 0, 100);
      if (action.next.height != null) action.next.height = clamp(action.next.height, 1, 100);
    }
    setPosition(action.next);
  }
  function end() {
    if (!gesture.current) return;
    const { next, original } = gesture.current;
    gesture.current = null;
    document
      .querySelectorAll(".cs-page-preview.dragging-guides")
      .forEach((preview) => preview.classList.remove("dragging-guides"));
    if (next !== original) onChange?.(artwork.id, next);
    currentPosition.current = next;
  }
  function cancel(event?: React.PointerEvent) {
    event?.stopPropagation();
    if (gesture.current) {
      currentPosition.current = gesture.current.original;
      setPosition(gesture.current.original);
    }
    gesture.current = null;
    document
      .querySelectorAll(".cs-page-preview.dragging-guides")
      .forEach((preview) => preview.classList.remove("dragging-guides"));
  }
  if (isCoverBackground) {
    const frame = {
      left: `${position.x}%`,
      top: `${position.y}%`,
      width: `${position.width}%`,
      height: `${position.height ?? 100}%`,
      transform: `rotate(${position.rotation || 0}deg)`,
    };
    return (
      <>
        <div className="brochure-cover-background-layer" style={{ ...frame, opacity: position.opacity }} aria-hidden="true">
          <BannerImage artwork={position} />
        </div>
        {onChange && (
          <div
            className="brochure-floating-artwork cover-background-handles is-selected"
            data-export-hide="true"
            style={frame}
            onPointerDown={(event) => start(event, "move")}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={cancel}
            onLostPointerCapture={cancel}
          >
            <CornerHandles
              label={t("Cover background image")}
              onStart={(event) => start(event, "resize")}
            />
          </div>
        )}
      </>
    );
  }
  const color =
    isBanner &&
    position.backgroundColor &&
    !/^#[0-9a-f]{6}00$/i.test(position.backgroundColor)
      ? position.color || "#ffffff"
      : resolveColor(position.color);
  const fill =
    position.fade === "top"
      ? `linear-gradient(to bottom, ${color}, transparent)`
      : position.fade === "bottom"
        ? `linear-gradient(to top, ${color}, transparent)`
        : position.fade === "right"
          ? `linear-gradient(to right, ${color} 38%, transparent 85%)`
          : position.fade === "edges"
          ? `radial-gradient(ellipse, transparent 25%, ${color} 100%)`
          : color;
  // Legacy offer banners have an opaque default fill. A separate photo
  // in the same frame must remain visible regardless of insertion order.
  const usePhoto = imageBanner && position.productBanner?.offer &&
    position.backgroundColor?.toLowerCase() === "#5996ba" &&
    (position.image || pageLayers.some(layer =>
      layer.id !== position.id && layer.layoutRole === "banner" &&
      layer.image && !layer.hidden && layer.opacity !== 0 &&
      (!layer.productBanner?.offer || layer.productBanner.layout === "image-only") &&
      layer.x < position.x + position.width && position.x < layer.x + layer.width &&
      layer.y < position.y + (position.height ?? 0) && position.y < layer.y + (layer.height ?? 0)
    ));
  const bannerFill = usePhoto ? "transparent" : position.backgroundColor;
  const frame: React.CSSProperties = {
    left: `${position.x}%`,
    top: `${position.y}%`,
    width: `${position.width}%`,
    ...(artwork.type === "overlay" || position.height != null
      ? { height: `${position.height || 35}%` }
      : {}),
    transform: `rotate(${position.rotation || 0}deg)`,
    opacity: position.opacity ?? 1,
  };
  return (
    <>
    {separateBackground && (
      <div ref={setBackgroundTarget}
        className="brochure-floating-artwork layered-banner banner-backdrop-slot"
        style={{ ...frame, zIndex: 0, background: bannerFill }} />
    )}
    <div
      data-banner-foreground={separateBackground || undefined}
      className={`brochure-floating-artwork${isText ? " page-text-artwork" : ""}${isBanner ? " page-banner-artwork" : ""}${isBanner && layeredBanner ? " layered-banner" : ""}${selected ? " is-selected" : ""}`}
      data-has-banner-text-offer={hasTextOffer || undefined}
      {...(onChange
        ? artworkRotationTarget(
            artwork.id,
            artwork.name || artwork.label || t(isText ? "Text" : "Page artwork"),
            position.rotation || 0,
            (rotation) => change({ rotation }),
          )
        : {})}
      style={{
        ...frame,
        zIndex: backgroundBanner ? 0 : onChange && selected
          ? Math.max(position.zIndex ?? 2, 20)
          : (position.zIndex ?? 2),
        ...(!separateBackground && isBanner && position.backgroundColor
          ? { background: bannerFill }
          : {}),
        ...(position.shadow
          ? {
              filter: `drop-shadow(0 1cqw 1.5cqw ${position.shadowColor || "#1c4075"})`,
            }
          : {}),
      }}
      onDoubleClick={
        onChange && isImage && !layeredBanner
          ? (event) => {
              event.stopPropagation();
              if (editBanner) editBanner(artwork.id);
              else manageImage(t("Replace page image"));
            }
          : undefined
      }
      tabIndex={onChange && isImage ? 0 : undefined}
      onFocus={onChange && isImage ? onSelect : undefined}
      onClick={onChange && isImage ? onSelect : undefined}
      onDragOver={
        onChange && isImage
          ? (event) => {
              if ([...event.dataTransfer.types].includes("Files")) {
                event.preventDefault();
                event.stopPropagation();
              }
            }
          : undefined
      }
      onDrop={
        onChange && isImage
          ? (event) => {
              const file = event.dataTransfer.files[0];
              if (file) {
                event.preventDefault();
                event.stopPropagation();
                void replace(file);
              }
            }
          : undefined
      }
      onPointerDown={
        onChange
          ? (event) => {
              onSelect();
              if (!isText || event.currentTarget.closest(".cs-brochure-rotate-mode"))
                start(event, "move");
            }
          : undefined
      }
      onPointerMove={onChange ? move : undefined}
      onPointerUp={onChange ? end : undefined}
      onPointerCancel={onChange ? cancel : undefined}
      onLostPointerCapture={onChange ? cancel : undefined}
    >
      {artwork.type === "text" ? (
        <p
          key={`${position.textRuns?.length ? "runs" : "plain"}-${textRevision}`}
          className="page-layer-text"
          ref={text}
          data-text-layer={artwork.id}
          data-empty-label={
            onChange && artwork.id === MONTHLY_COVER_MESSAGE_ID
              ? t("Add a cover message")
              : undefined
          }
          style={{
            color,
            fontSize: `${position.fontSize || 4}cqw`,
            fontWeight: position.fontWeight ?? 700,
            fontStyle: position.fontStyle || "normal",
            fontFamily: textFontCss(slantBoldFace ? `${position.fontFamily} Bold` : position.fontFamily),
            ...(slantBoldFace ? { fontSynthesis: "style" } : {}),
            letterSpacing: `${position.letterSpacing ?? 0}em`,
            ...(position.wordSpacing != null
              ? { wordSpacing: `${position.wordSpacing}em` }
              : {}),
            ...(position.whiteSpace ? { whiteSpace: position.whiteSpace } : {}),
            lineHeight: position.lineHeight ?? 1.1,
            textAlign: position.textAlign || "left",
            ...(isBanner
              ? {
                  padding: `${position.padding ?? 1.2}cqw`,
                  justifyContent:
                    position.textVerticalAlign === "top"
                      ? "flex-start"
                      : position.textVerticalAlign === "bottom"
                        ? "flex-end"
                        : "center",
                }
              : {}),
          }}
          contentEditable={onChange ? true : undefined}
          suppressContentEditableWarning
          role={onChange ? "textbox" : undefined}
          aria-label={onChange ? t("Edit page text") : undefined}
          tabIndex={onChange ? 0 : undefined}
          onFocus={onChange ? onSelect : undefined}
          onPointerDown={
            onChange
              ? (event) => {
                  if (event.currentTarget.closest(".cs-brochure-rotate-mode")) return;
                  event.stopPropagation();
                  onSelect();
                }
              : undefined
          }
          onClick={onChange ? (event) => event.stopPropagation() : undefined}
          onDoubleClick={
            onChange ? (event) => event.stopPropagation() : undefined
          }
          onBlur={
            onChange ? (event) => saveText(event.currentTarget) : undefined
          }
          onKeyDown={
            onChange
              ? (event) => {
                  event.stopPropagation();
                  if (
                    (event.metaKey || event.ctrlKey) &&
                    ["b", "i"].includes(event.key.toLowerCase())
                  ) {
                    event.preventDefault();
                    saveText(event.currentTarget);
                    change(
                      event.key.toLowerCase() === "b"
                        ? {
                            fontWeight:
                              (currentPosition.current.fontWeight ?? 700) >= 600
                                ? 400
                                : 700,
                          }
                        : {
                            fontStyle:
                              currentPosition.current.fontStyle === "italic"
                                ? "normal"
                                : "italic",
                          },
                    );
                  } else if (event.key === "Enter" && event.shiftKey) {
                    event.preventDefault();
                    insertPlainText(event.currentTarget, "\n");
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    saveText(event.currentTarget);
                    event.currentTarget.blur();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.currentTarget.textContent = position.text || "";
                    setTextRevision((value) => value + 1);
                    event.currentTarget.blur();
                  }
                }
              : undefined
          }
          onPaste={
            onChange
              ? (event) => {
                  event.preventDefault();
                  insertPlainText(
                    event.currentTarget,
                    event.clipboardData
                      .getData("text/plain")
                      .replace(/\r\n/g, "\n"),
                  );
                }
              : undefined
          }
        >
          {position.textRuns?.length &&
          position.textRuns.map((run) => run.text).join("") ===
            (position.text || "") ? (
            <span className="page-text-runs">
              {position.textRuns.map((run, index) => (
                <em
                  key={index}
                  style={{
                    fontSize: `${run.fontScale}em`,
                    verticalAlign: run.verticalAlign || "baseline",
                    fontWeight: run.fontWeight ?? "inherit",
                    fontStyle: run.fontStyle || "normal",
                    color: run.color || "inherit",
                    lineHeight: 1,
                  }}
                >
                  {run.text}
                </em>
              ))}
            </span>
          ) : (
            position.text
          )}
        </p>
      ) : isShape ? (
        <svg
          className="page-layer-shape"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          width="100%"
          height="100%"
          aria-label={artwork.name || t("Color layer")}
          role="img"
          style={{
            display: "block",
            overflow: "visible",
            pointerEvents: "none",
          }}
        >
          {position.shapePath ? (
            <path
              d={position.shapePath}
              fill={position.fill || position.color || "#ffffff"}
              stroke={position.stroke || "none"}
              strokeWidth={position.strokeWidth || 0}
            />
          ) : (
            <rect
              width="100"
              height="100"
              fill={position.fill || position.color || "#ffffff"}
              stroke={position.stroke || "none"}
              strokeWidth={position.strokeWidth || 0}
            />
          )}
        </svg>
      ) : artwork.type === "overlay" ? (
        <div className="page-layer-overlay" style={{ background: fill }} />
      ) : (artwork.productBanner || (layeredBanner && isBanner)) && renderProductBanner ? (
        <BannerBackgroundTarget.Provider value={separateBackground ? backgroundTarget : null}>
          {renderProductBanner(position, onChange ? change : undefined)}
        </BannerBackgroundTarget.Provider>
      ) : isBanner ? (
        <BannerImage artwork={position} enableProductLink={!onChange} />
      ) : (
        <PageImage artwork={position} />
      )}
      {hasTextOffer && renderProductBanner?.(position, onChange ? change : undefined)}
      {onChange && (
        <div data-export-hide="true">
          <CornerHandles
            label={t("Page artwork")}
            className="artwork-resize"
            onStart={(event) => start(event, "resize")}
          />
          {(isImage || editBanner) && (
            <button
              type="button"
              className="page-image-manage"
              aria-label={editBanner ? bannerButtonLabel : t("Manage image")}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                if (editBanner) editBanner(artwork.id);
                else if (editCover) editCover();
                else manageImage();
              }}
            >
              <EditorIcon name={editBanner || editCover ? "edit" : "image"} />
              {!(layeredBanner && isBanner) && <span>{editBanner ? bannerButtonLabel : t("Manage image")}</span>}
            </button>
          )}
          {layeredBanner && isBanner && (
            <button type="button" className="page-banner-move" aria-label={t("Move banner")} title={t("Move banner")}
              onPointerDown={(event) => start(event, "move")}>
              <EditorIcon name="move" />
            </button>
          )}
          {isImage && (
            <input
              ref={upload}
              hidden
              type="file"
              accept="image/*"
              aria-label={t("Replace page image")}
              onChange={(event) => {
                void replace(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          )}
          {error && <small role="alert">{error}</small>}
          {isText ? (
            <>
              <button
                type="button"
                className="page-text-move"
                hidden={selected}
                aria-label={t("Move text")}
                title={t("Move text")}
                onPointerDown={(event) => start(event, "move")}
              >
                <EditorIcon name="move" />
                <span>{t("Move text")}</span>
              </button>
              {selected && (
                <PageTextToolbar
                  artwork={position}
                  preferredFonts={preferredFonts}
                  extraControls={
                    isBanner ? (
                      <PageBannerFields artwork={position} onChange={change} />
                    ) : undefined
                  }
                  textRef={text}
                  onChange={change}
                  onMoveStart={(event) => {
                    if (text.current) saveText(text.current);
                    start(event, "move");
                  }}
                  onMove={move}
                  onMoveEnd={end}
                  onMoveCancel={cancel}
                  beforeFormat={() => {
                    if (text.current) saveText(text.current);
                  }}
                  onRemove={() => onRemove?.(artwork.id)}
                />
              )}
            </>
          ) : (
            <button
              type="button"
              className="artwork-remove"
              aria-label={t("Remove artwork")}
              title={t("Remove artwork")}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                onRemove?.(artwork.id);
              }}
            >
              ×
            </button>
          )}
        </div>
      )}
    </div>
    </>
  );
}
