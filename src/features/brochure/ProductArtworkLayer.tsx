import {
  CornerHandles,
  resizeFromCorner,
  type ResizeCorner,
} from "./resizeCorners";
import type { Artwork, Box, Campaign, Product } from "../../domain/models";
import React, { useLayoutEffect, useRef, useState } from "react";
import { optionalProductLabelKind } from "./optionalProductLabels";
import { textFontCss } from "./textFonts";
import { autoWifiBadge, effectiveProductArtworks, isExtraProductImage, toggleImageDepth, usesProductArtworkLayer, wifiClearanceRatio } from "./productArtwork";
import {
  normalizeScreenPhotoSource,
  detectedTelevisionScreenBox,
  screenPhotoSource,
  televisionScreenForAnnotation,
  visibleImageBounds,
} from "./screenGeometry";
import { isTelevision, otherScreenInches, tvScreenInches } from "./tvSpecs";
import { tvInchesEmbedded } from "./imageReview";
import { EditableScreenAnnotation } from "./EditableScreenAnnotation";
import {
  phoneAnnotationBaseBox,
  deviceAnnotationBox,
  televisionAnnotationBaseBox,
  usesPhoneCornerAnnotation,
  type ScreenAnnotationPlacement,
  type ScreenAnnotationType,
} from "./screenAnnotationGeometry";
import { bundleMemberByCode, updateBundleMember } from "./bundleMemberUpdates";
import { t } from "./i18n";
import { EditorIcon } from "./EditorIcon";
import { isGroomingPhoto, productPhotoWithoutPlainBackdrop } from "./productPhotoBackdrop";
import { hasApplePhotos, isDishwasher, isApplePhotoArtwork, isAppleProduct } from "./productTypes";
import { useProductImageFit } from "./useProductImageFit";
import { screenGeometryImageUrl } from "./tvWallpaperFit";
import { screenArtworkFit } from "./screenArtworkFit";
import { hasManualBrochureOffset, measureWithoutRotation, useBrochureRotation } from "./brochureRotation";
import "../../styles/product-artwork-layer.css";
import "../../styles/tv-wallpaper-fit.css";

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.max(minimum, Math.min(maximum, value));
const number = (value: unknown, fallback: number) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

function positionOffset(value: string | undefined, available: number) {
  if (value === "left" || value === "top") return 0;
  if (value === "right" || value === "bottom") return available;
  if (value?.endsWith("%"))
    return (available * number(parseFloat(value), 50)) / 100;
  return available / 2;
}

// Returned percentages use the overlay's coordinates, including CSS preview scale.
export function productArtworkImageBox(
  image: HTMLImageElement | null | undefined,
  layer: HTMLElement | null | undefined,
): Box | null {
  if (!image?.naturalWidth || !image?.naturalHeight || !layer) return null;
  const parent = layer.getBoundingClientRect();
  const rect = image.getBoundingClientRect();
  if (!parent.width || !parent.height || !rect.width || !rect.height)
    return null;
  const style =
    typeof getComputedStyle === "function" ? getComputedStyle(image) : null;
  const contained =
    !style ||
    !style.objectFit ||
    ["contain", "scale-down"].includes(style.objectFit);
  let width = contained
    ? Math.min(
        rect.width,
        (rect.height * image.naturalWidth) / image.naturalHeight,
      )
    : rect.width;
  let height = contained
    ? Math.min(
        rect.height,
        (rect.width * image.naturalHeight) / image.naturalWidth,
      )
    : rect.height;
  if (style?.objectFit === "scale-down") {
    const scale = rect.width / (image.clientWidth || rect.width);
    const shrink = Math.min(
      1,
      (image.naturalWidth * scale) / width,
      (image.naturalHeight * scale) / height,
    );
    width *= shrink;
    height *= shrink;
  }
  const position = (style?.objectPosition || "50% 50%").trim().split(/\s+/);
  const left =
    rect.left - parent.left + positionOffset(position[0], rect.width - width);
  const top =
    rect.top -
    parent.top +
    positionOffset(position[1] || "50%", rect.height - height);
  return {
    x: (left / parent.width) * 100,
    y: (top / parent.height) * 100,
    width: (width / parent.width) * 100,
    height: (height / parent.height) * 100,
  };
}

export function productArtworkPhotoBox(
  image: HTMLImageElement | null | undefined,
  layer: HTMLElement | null | undefined,
): Box | null {
  const box = productArtworkImageBox(image, layer);
  if (!box) return null;
  const visible = visibleImageBounds(image);
  if (visible) {
    return {
      x: box.x + visible.left * box.width,
      y: box.y + visible.top * box.height,
      width: box.width * (visible.right - visible.left),
      height: box.height * (visible.bottom - visible.top),
    };
  }
  return box;
}

export function bundleArtworkMember(product: Product, artwork: Artwork) {
  if (artwork.type !== "bundle-product" || artwork.memberCode == null)
    return null;
  return bundleMemberByCode(product, artwork.memberCode);
}

// Screen boxes use the complete source image, not its cropped visible bounds.
// Percentages relative to the member container stay attached while it moves.
export function bundleScreenArtworkPlacement(
  member: Product | null,
  image: HTMLImageElement | null,
  container: HTMLElement | null | undefined,
): Box | null {
  if (
    !member ||
    isAppleProduct(member) ||
    !isTelevision(member) ||
    !member.screenArtwork?.image
  )
    return null;
  const photo = productArtworkImageBox(image, container);
  if (!photo) return null;
  const screen = detectedTelevisionScreenBox(member, image);
  if (
    !screen ||
    ![screen.x, screen.y, screen.width, screen.height].every(Number.isFinite) ||
    screen.width <= 0 ||
    screen.height <= 0
  )
    return null;
  return {
    x: photo.x + screen.x * photo.width,
    y: photo.y + screen.y * photo.height,
    width: screen.width * photo.width,
    height: screen.height * photo.height,
  };
}

export interface BundleScreenAnnotation {
  inches: number;
  type: ScreenAnnotationType;
  style: React.CSSProperties;
}

export function bundleScreenAnnotationPlacement(
  member: Product | null,
  image: HTMLImageElement | null,
  container: HTMLElement | null | undefined,
  includeBareScreen = false,
): BundleScreenAnnotation | null {
  if (!member || !image || !container) return null;
  const television = tvScreenInches(member, includeBareScreen);
  const inches = television || otherScreenInches(member, includeBareScreen);
  const embeddedInRenderedPhoto =
    tvInchesEmbedded(member) &&
    normalizeScreenPhotoSource(screenPhotoSource(member, image)) ===
      normalizeScreenPhotoSource(
        member.image || member.localImage || member.imageUrl,
      );
  if (
    !inches ||
    (television && embeddedInRenderedPhoto && !member.screenArtwork?.image)
  )
    return null;
  const photo = productArtworkImageBox(image, container);
  if (!photo) return null;
  const rect = container.getBoundingClientRect();
  const visualScale = rect.width / (container.offsetWidth || rect.width) || 1;
  const width = rect.width / visualScale;
  const height = rect.height / visualScale;
  const photoBox = {
    left: (photo.x * width) / 100,
    top: (photo.y * height) / 100,
    width: (photo.width * width) / 100,
    height: (photo.height * height) / 100,
  };
  if (television) {
    const screen = televisionScreenForAnnotation(member, image);
    if (!screen) return null;
    return {
      inches,
      type: "television",
      style: {
        ...televisionAnnotationBaseBox({
          left: photoBox.left + screen.x * photoBox.width,
          top: photoBox.top + screen.y * photoBox.height,
          width: screen.width * photoBox.width,
          height: screen.height * photoBox.height,
        }),
      },
    };
  }
  const visible = visibleImageBounds(image);
  const visiblePhoto = {
    left: photoBox.left + (visible?.left || 0) * photoBox.width,
    top: photoBox.top + (visible?.top || 0) * photoBox.height,
    width: photoBox.width * (visible ? visible.right - visible.left : 1),
    height: photoBox.height * (visible ? visible.bottom - visible.top : 1),
  };
  if (usesPhoneCornerAnnotation(member))
    return {
      inches,
      type: "phone",
      style: { ...phoneAnnotationBaseBox(visiblePhoto) },
    };
  return {
    inches,
    type: "other",
    style: {
      ...deviceAnnotationBox(member, visiblePhoto, image, includeBareScreen),
    },
  };
}

interface ArtworkPhotoProps {
  artwork: Artwork;
  member: Product | null;
  label: string;
  fitPhoto?: boolean;
  anchorScreenLabel?: boolean;
  allowAnchorDrag?: boolean;
  onPointerDown?: React.PointerEventHandler<HTMLImageElement>;
  onMemberChange?: (
    field: "screenAnnotationPlacement",
    value: ScreenAnnotationPlacement,
  ) => void;
}

function ArtworkPhoto({
  artwork,
  member,
  label,
  fitPhoto = false,
  anchorScreenLabel = false,
  allowAnchorDrag = false,
  onPointerDown,
  onMemberChange,
}: ArtworkPhotoProps) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [imageReady, setImageReady] = useState(0);
  const [cutout, setCutout] = useState<{ source: string; image: string }>();
  const refinePhoto = Boolean(member && (member.excelSource?.refineCutout || isGroomingPhoto(member.name)));
  const prepare = allowAnchorDrag && member && !member.brochureImageManual &&
    (!member.aiCutoutValidated || refinePhoto) && !isTelevision(member) && !hasApplePhotos(member);
  const photo = prepare && cutout && cutout.source === artwork.image ? cutout.image : artwork.image;
  const base = { x: 50, y: 50, scale: 1 };
  const fitted = useProductImageFit({
    imageRef,
    wrapRef,
    source: photo,
    ready: imageReady,
    base,
    placement: fitPhoto ? null : base,
  });
  const [screen, setScreen] = useState<Box | null>(null);
  const [annotation, setAnnotation] = useState<BundleScreenAnnotation | null>(
    null,
  );
  useLayoutEffect(() => {
    if (!member) {
      setScreen(null);
      setAnnotation(null);
      return;
    }
    const image = imageRef.current;
    const container = image?.parentElement;
    const card = container?.closest(".brochure-product,.social-canvas");
    const update = () => {
      const next = bundleScreenArtworkPlacement(member, image, container);
      setScreen((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
      const nextAnnotation = bundleScreenAnnotationPlacement(
        member,
        image,
        container,
        allowAnchorDrag,
      );
      setAnnotation((current) =>
        JSON.stringify(current) === JSON.stringify(nextAnnotation)
          ? current
          : nextAnnotation,
      );
    };
    update();
    card?.addEventListener("brochure-photo-clearance", update);
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    if (container) observer?.observe(container);
    if (image) {
      observer?.observe(image);
      image.addEventListener("load", update);
      image.addEventListener("error", update);
    }
    const mutations =
      typeof MutationObserver === "function"
        ? new MutationObserver(update)
        : null;
    if (image)
      mutations?.observe(image, {
        attributes: true,
        attributeFilter: ["style", "class", "src"],
      });
    if (container)
      mutations?.observe(container, {
        attributes: true,
        attributeFilter: ["style", "class"],
      });
    return () => {
      observer?.disconnect();
      mutations?.disconnect();
      image?.removeEventListener("load", update);
      image?.removeEventListener("error", update);
      card?.removeEventListener("brochure-photo-clearance", update);
    };
  }, [member, artwork.image, fitted.x, fitted.y, fitted.scale, allowAnchorDrag]);
  return (
    <>
      <img
        ref={(image) => {
          imageRef.current = image;
          wrapRef.current = image?.parentElement as HTMLDivElement | null;
        }}
        src={
          member && isTelevision(member) && artwork.image
            ? screenGeometryImageUrl(artwork.image)
            : photo
        }
        crossOrigin={
          member && isTelevision(member) ? "use-credentials" : undefined
        }
        data-brochure-photo-source={photo !== artwork.image ? artwork.image : undefined}
        alt={label}
        draggable={false}
        referrerPolicy="no-referrer"
        onPointerDown={onPointerDown}
        onLoad={(event) => {
          if (prepare && photo && photo === artwork.image) {
            const image = productPhotoWithoutPlainBackdrop(event.currentTarget,
              isDishwasher(member) || /\b(?:furr[eëa]|oven)\b/i.test(member.name), refinePhoto);
            if (image) setCutout({ source: photo, image });
          }
          setImageReady((current) => current + 1);
        }}
        style={
          fitPhoto
            ? {
                transform: `translate(${(fitted.x ?? 50) - 50}%, ${(fitted.y ?? 50) - 50}%) scale(${fitted.scale})`,
              }
            : undefined
        }
      />
      {screen && member?.screenArtwork?.image && (
        <img
          className="bundle-screen-artwork"
          src={member.screenArtwork.image}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          style={{
            objectFit: screenArtworkFit(member),
            background: "#000",
            left: `${screen.x}%`,
            top: `${screen.y}%`,
            width: `${screen.width}%`,
            height: `${screen.height}%`,
          }}
        />
      )}
      {annotation && member && (
        <EditableScreenAnnotation
          product={member}
          anchorToPhoto={anchorScreenLabel}
          allowAnchorDrag={allowAnchorDrag}
          inches={annotation.inches}
          type={annotation.type}
          className="bundle-inch-label"
          style={annotation.style}
          onChange={onMemberChange}
        />
      )}
    </>
  );
}

interface ArtworkPosition {
  x: number;
  y: number;
  width: number;
  height?: number;
}

export function productArtworkPlacement(
  artwork: Artwork,
  photoBox: Box | null,
  photoArea: Box | null,
): ArtworkPosition | null {
  const values: ArtworkPosition = {
    x: number(artwork.x, 50),
    y: number(artwork.y, 50),
    width: Math.max(0.1, number(artwork.width, 20)),
  };
  if (artwork.height != null)
    values.height = Math.max(0.1, number(artwork.height, 50));
  if (!["image", "photo-area"].includes(artwork.relativeTo || ""))
    return values;
  const box = artwork.relativeTo === "photo-area" ? photoArea : photoBox;
  if (!box) return null;
  return {
    x: box.x + (box.width * values.x) / 100,
    y: box.y + (box.height * values.y) / 100,
    width: (box.width * values.width) / 100,
    ...(values.height != null
      ? { height: (box.height * values.height) / 100 }
      : {}),
  };
}

function artworkIndex(items: Artwork[], artwork: Artwork, fallback: number) {
  return artwork.id == null
    ? fallback
    : items.findIndex((item) => item.id === artwork.id);
}

interface ProductArtworkLayerProps {
  product: Product;
  imageRef?: React.RefObject<HTMLImageElement | null>;
  photoAreaRef?: React.RefObject<HTMLDivElement | null>;
  onChange?: (field: keyof Product, value: Product[keyof Product]) => void;
  editable?: boolean;
  campaign?: Partial<Campaign>;
  photoRelativeOnly?: boolean;
  allowPhotoOverflow?: boolean;
  onEditPhoto?: (artwork: Artwork) => void;
}
interface ArtworkGesture {
  artwork: Artwork;
  index: number;
  key: string | number;
  kind: "move" | "resize";
  corner?: ResizeCorner;
  parent: DOMRect;
  original: ArtworkPosition;
  pointerId: number;
  x: number;
  y: number;
  aspect: number;
  constrainToCard: boolean;
  allowPhotoOverflow: boolean;
  next: Artwork | null;
}
export function ProductArtworkLayer({
  product,
  imageRef,
  photoAreaRef,
  onChange,
  editable = true,
  campaign = {},
  photoRelativeOnly = false,
  allowPhotoOverflow = false,
  onEditPhoto,
}: ProductArtworkLayerProps) {
  const rotate = useBrochureRotation("product", product.code);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const gesture = useRef<ArtworkGesture | null>(null);
  const artworks: Artwork[] = effectiveProductArtworks(product, campaign);
  const latest = useRef(artworks);
  latest.current = artworks;
  const [photoBox, setPhotoBox] = useState<Box | null>(null);
  const [photoArea, setPhotoArea] = useState<Box | null>(null);
  const [draft, setDraft] = useState<{
    key: string | number;
    value: Artwork;
  } | null>(null);
  const [selected, setSelected] = useState<string | number | null>(null);
  const canEdit = editable && typeof onChange === "function";

  useLayoutEffect(() => {
    const image = imageRef?.current;
    const layer = layerRef.current;
    const area = photoAreaRef?.current || layer?.parentElement;
    const update = () => {
      const next = productArtworkPhotoBox(image, layer);
      setPhotoBox((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
      const parent = layer?.getBoundingClientRect();
      const rect = area?.getBoundingClientRect();
      const bounds =
        parent?.width && parent.height && rect
          ? {
              x: ((rect.left - parent.left) / parent.width) * 100,
              y: ((rect.top - parent.top) / parent.height) * 100,
              width: (rect.width / parent.width) * 100,
              height: (rect.height / parent.height) * 100,
            }
          : null;
      setPhotoArea((current) =>
        JSON.stringify(current) === JSON.stringify(bounds) ? current : bounds,
      );
    };
    update();
    const clearanceSource = area?.closest(".social-canvas") || area;
    clearanceSource?.addEventListener("brochure-photo-clearance", update);
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    if (layer) observer?.observe(layer);
    if (area) observer?.observe(area);
    if (image) {
      observer?.observe(image);
      image.addEventListener("load", update);
      image.addEventListener("error", update);
    }
    // Moving/scaling the photo changes its transform without changing its layout size.
    const mutations =
      typeof MutationObserver === "function"
        ? new MutationObserver(update)
        : null;
    if (image)
      mutations?.observe(image, {
        attributes: true,
        attributeFilter: ["style", "class", "src"],
      });
    return () => {
      observer?.disconnect();
      mutations?.disconnect();
      image?.removeEventListener("load", update);
      image?.removeEventListener("error", update);
      clearanceSource?.removeEventListener("brochure-photo-clearance", update);
    };
  }, [
    imageRef,
    photoAreaRef,
    product.image,
    product.brochureImagePlacement,
    product.postImagePlacement,
    product.brochureCardSize,
  ]);

  function placedArtwork(item: Artwork) {
    const box = productArtworkPlacement(item, photoBox, photoArea);
    if (box && photoBox && campaign.wifiAbovePhoto && autoWifiBadge(item)) {
      const layer = layerRef.current;
      if (layer?.offsetHeight) {
        const clearance = box.width * layer.offsetWidth / layer.offsetHeight * wifiClearanceRatio;
        return { ...box, x: clamp(box.x, 0, 100 - box.width), y: photoBox.y - clearance };
      }
    }
    if (!box || !photoBox || campaign.brochureWorkflowVersion !== 1 ||
        item.id !== "printer-wifi" || item.relativeTo !== "image" || item.manualPlacement) return box;
    const layer = layerRef.current;
    if (!layer?.offsetHeight) return box;
    const height = box.width * layer.offsetWidth / layer.offsetHeight * (44 / 64);
    const above = photoBox.y - height - 1;
    // Use the gap between rows when there is enough space above the printer.
    const page = layer.closest(".brochure-page");
    const card = layer.closest(".brochure-product");
    const bounds = layer.getBoundingClientRect();
    if (above < 0 && page && card && bounds.height) {
      const left = bounds.left + box.x * bounds.width / 100;
      const right = left + box.width * bounds.width / 100;
      const top = bounds.top + above * bounds.height / 100;
      const clear = top > page.getBoundingClientRect().top &&
        ![...page.querySelectorAll(".brochure-product, .brochure-banner")].some(node => {
          if (node === card || node.contains(card)) return false;
          const rect = node.getBoundingClientRect();
          return rect.left < right && rect.right > left && rect.top < bounds.top && rect.bottom + 2 > top;
        });
      if (clear) return { ...box, x: clamp(box.x, 0, 100 - box.width), y: above };
    }
    // Use the side gutter if the top of the printer is flush with the card.
    if (above < 0 && photoBox.x + photoBox.width + box.width + 1 < 100)
      return { ...box, x: photoBox.x + photoBox.width + 1, y: Math.max(0, photoBox.y) };
    return { ...box, x: clamp(box.x, 0, 100 - box.width), y: Math.max(0, above) };
  }

  function editableFrame(artwork: Artwork, target: HTMLElement) {
    const itemNode = target.closest<HTMLElement>(".product-artwork-item");
    const placed = placedArtwork(artwork);
    const parent = layerRef.current?.getBoundingClientRect();
    const item = measureWithoutRotation(itemNode, () => itemNode?.getBoundingClientRect());
    if (!placed || !parent?.width || !parent.height || !item?.width || !item.height) return;
    const freePhoto = allowPhotoOverflow &&
      (artwork.type === "bundle-product" || isExtraProductImage(artwork));
    // Start from the displayed frame when Apple clearance has fitted it.
    // Otherwise the photo jumps as soon as the gesture takes over.
    const fitted = freePhoto && itemNode?.dataset.applePhotoClearance === "true" &&
      !hasManualBrochureOffset(itemNode) && (itemNode.style.scale || itemNode.style.translate);
    const original = fitted ? {
      x: (item.left - parent.left) / parent.width * 100,
      y: (item.top - parent.top) / parent.height * 100,
      width: item.width / parent.width * 100,
      ...(placed.height === undefined ? {} : { height: item.height / parent.height * 100 }),
    } : placed;
    return { parent, original, aspect: item.height / item.width, freePhoto };
  }

  function start(
    event: React.PointerEvent<HTMLElement>,
    artwork: Artwork,
    index: number,
    kind: ArtworkGesture["kind"],
  ) {
    if (!canEdit || event.button !== 0) return;
    const frame = editableFrame(artwork, event.currentTarget);
    if (!frame) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const key = artwork.id ?? index;
    setSelected(key);
    layerRef.current
      ?.closest(".cs-page-preview")
      ?.classList.add("dragging-guides");
    gesture.current = {
      artwork,
      index,
      key,
      kind,
      corner: (event.currentTarget.dataset.resizeCorner ||
        "bottom-right") as ResizeCorner,
      parent: frame.parent,
      original: frame.original,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      aspect: frame.aspect,
      constrainToCard: Boolean(layerRef.current?.closest(".social-canvas")),
      allowPhotoOverflow: frame.freePhoto,
      next: null,
    };
  }

  function move(event: React.PointerEvent<HTMLDivElement>) {
    const action = gesture.current;
    if (!action || event.pointerId !== action.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const dx = event.clientX - action.x,
      dy = event.clientY - action.y;
    if (!action.next && Math.hypot(dx, dy) < 2) return;
    const { original, parent, aspect } = action;
    let next: ArtworkPosition;
    if (action.kind === "move") {
      const height = (original.width * parent.width * aspect) / parent.height;
      next = {
        ...original,
        x: clamp(
          original.x + (dx / parent.width) * 100,
          action.constrainToCard ? 0 : -Infinity,
          action.constrainToCard ? Math.max(0, 100 - original.width) : Infinity,
        ),
        y: clamp(
          original.y + (dy / parent.height) * 100,
          action.constrainToCard ? 0 : -Infinity,
          action.constrainToCard ? Math.max(0, 100 - height) : Infinity,
        ),
      };
    } else {
      const height =
        original.height ??
        (original.width * parent.width * aspect) / parent.height;
      const resized = resizeFromCorner(
        { ...original, height },
        (dx / parent.width) * 100,
        (dy / parent.height) * 100,
        action.corner,
        action.allowPhotoOverflow
          ? { lockAspect: true, minWidth: 1 }
          : { lockAspect: true, minWidth: 1, maxWidth: 100, maxHeight: 100 },
      );
      next = {
        ...original,
        x: resized.x,
        y: resized.y,
        width: resized.width,
        ...(original.height != null ? { height: resized.height } : {}),
      };
    }
    action.next = {
      ...action.artwork,
      ...next,
      relativeTo: "product",
      manualPlacement: true,
      ...(action.allowPhotoOverflow && { allowOverflow: true }),
    };
    setDraft({ key: action.key, value: action.next });
  }

  function end(event: React.PointerEvent<HTMLDivElement>, cancelled = false) {
    const action = gesture.current;
    if (!action || event.pointerId !== action.pointerId) return;
    event.stopPropagation();
    gesture.current = null;
    layerRef.current
      ?.closest(".cs-page-preview")
      ?.classList.remove("dragging-guides");
    setDraft(null);
    if (!cancelled && action.next)
      savePosition(action.artwork, action.index, action.next, action.allowPhotoOverflow);
  }

  function savePosition(artwork: Artwork, fallback: number, next: ArtworkPosition, freePhoto: boolean) {
    const index = artworkIndex(latest.current, artwork, fallback);
    if (index < 0) return;
    onChange?.("productArtworks", latest.current.map((item, i) =>
      i === index ? {
        ...item,
        x: next.x,
        y: next.y,
        width: next.width,
        ...(next.height === undefined ? {} : { height: next.height }),
        ...(optionalProductLabelKind(item) && item.type === "text" && item.width > 0 && {
          fontSize: ((item.fontSize || 2) * next.width) / item.width,
        }),
        relativeTo: "product",
        manualPlacement: true,
        ...(freePhoto && { allowOverflow: true }),
      } : item,
    ));
  }

  function resizePhoto(event: React.MouseEvent<HTMLButtonElement>, artwork: Artwork, index: number, factor: number) {
    const frame = editableFrame(artwork, event.currentTarget);
    if (!frame?.freePhoto) return;
    const current = frame.original;
    const width = Math.max(1, current.width * factor);
    const height = current.height === undefined ? undefined : current.height * width / current.width;
    setSelected(artwork.id ?? index);
    savePosition(artwork, index, {
      x: current.x + (current.width - width) / 2,
      y: current.y + (height === undefined
        ? (current.width - width) * frame.parent.width * frame.aspect / frame.parent.height
        : current.height! - height) / 2,
      width,
      ...(height === undefined ? {} : { height }),
    }, true);
  }

  function remove(
    event: React.MouseEvent<HTMLButtonElement>,
    artwork: Artwork,
    fallback: number,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const index = artworkIndex(latest.current, artwork, fallback);
    if (index < 0 || !canEdit) return;
    gesture.current = null;
    setDraft(null);
    setSelected(null);
    onChange?.(
      "productArtworks",
      latest.current.filter((_, i) => i !== index),
    );
  }

  return (
    <div
      ref={layerRef}
      className={`product-artwork-layer${canEdit ? " editable" : ""}`}
    >
      {artworks.map((artwork, index) => {
        if (photoRelativeOnly && !usesProductArtworkLayer(artwork)) return null;
        const key = artwork.id ?? index;
        const displayedArtwork = draft?.key === key ? draft.value : artwork;
        const position = placedArtwork(displayedArtwork);
        const optionalLabel = optionalProductLabelKind(artwork);
        if ((!artwork.image && !optionalLabel) || !position || artwork.hidden)
          return null;
        const label = artwork.label || t("Additional image");
        const member = bundleArtworkMember(product, artwork);
        const extra = isExtraProductImage(artwork);
        const applePhoto = isApplePhotoArtwork(product, artwork.type, member);
        const freePhoto = allowPhotoOverflow && displayedArtwork.allowOverflow === true;
        return (
          <div
            key={key}
            className={`product-artwork-item${artwork.type === "bundle-product" ? " bundle-product-image" : ""}${selected === key ? " selected" : ""}`}
            data-extra-image={extra || undefined}
            title={extra && canEdit ? t("Drag to move, resize from a corner, or double-click to switch layers") : undefined}
            onDoubleClick={extra && canEdit ? event => {
              if ((event.target as Element).closest("button")) return;
              event.preventDefault();
              event.stopPropagation();
              const current = artworkIndex(latest.current, artwork, index);
              if (current >= 0) onChange?.("productArtworks", toggleImageDepth(latest.current, current));
            } : undefined}
            data-bundle-artwork-code={
              artwork.type === "bundle-product" ? artwork.memberCode : undefined
            }
            data-monochrome-badge={
              artwork.type === "wifi" &&
              artwork.image?.includes("/product-badges/wifi.svg")
                ? "true"
                : undefined
            }
            data-apple-photo-clearance={
              applePhoto && !freePhoto
                ? "true"
                : undefined
            }
            data-apple-photo-manual={
              applePhoto && !freePhoto &&
              (artwork.manualPlacement ||
                (artwork.type === "image" && artwork.relativeTo === "product"))
                ? "true"
                : undefined
            }
            {...rotate(`artwork:${key}`, `${label} · ${product.name}`, {
              left: `${position.x}%`,
              top: `${position.y}%`,
              width: `${position.width}%`,
              zIndex: artwork.zIndex ?? 14,
              ...(position.height != null
                ? { height: `${position.height}%` }
                : {}),
            })}
            onPointerMove={canEdit ? move : undefined}
            onPointerUp={canEdit ? end : undefined}
            onPointerCancel={canEdit ? (event) => end(event, true) : undefined}
            onLostPointerCapture={
              canEdit ? (event) => end(event, true) : undefined
            }
          >
            {optionalLabel ? (
              <svg
                width="100%"
                height="100%"
                viewBox={`0 0 1000 ${(1000 * (artwork.height || 7)) / artwork.width}`}
                role="img"
                aria-label={label}
                preserveAspectRatio={
                  artwork.type === "shape" ? "none" : "xMidYMid meet"
                }
                style={{
                  display: "block",
                  overflow: "visible",
                  cursor: canEdit ? "move" : undefined,
                }}
                onPointerDown={
                  canEdit
                    ? (event) =>
                        start(
                          event as unknown as React.PointerEvent<HTMLElement>,
                          artwork,
                          index,
                          "move",
                        )
                    : undefined
                }
              >
                {artwork.type === "shape" ? (
                  <rect
                    width="1000"
                    height="100%"
                    fill={artwork.fill || artwork.color || "#fa321e"}
                  />
                ) : (
                  <text
                    x={
                      artwork.textAlign === "left"
                        ? 0
                        : artwork.textAlign === "right"
                          ? 1000
                          : 500
                    }
                    y="50%"
                    dominantBaseline="central"
                    textAnchor={
                      artwork.textAlign === "left"
                        ? "start"
                        : artwork.textAlign === "right"
                          ? "end"
                          : "middle"
                    }
                    fill={artwork.color || "#ffffff"}
                    fontFamily={textFontCss(artwork.fontFamily)}
                    fontWeight={artwork.fontWeight || 700}
                    fontStyle={artwork.fontStyle || "normal"}
                    fontSize={(1000 * (artwork.fontSize || 2)) / artwork.width}
                  >
                    {artwork.text}
                  </text>
                )}
              </svg>
            ) : (
              <ArtworkPhoto
                artwork={artwork}
                member={member}
                label={label}
                anchorScreenLabel={Boolean(photoAreaRef)}
                allowAnchorDrag={campaign.brochureWorkflowVersion === 1}
                fitPhoto={
                  "fitVisiblePhoto" in artwork &&
                  artwork.fitVisiblePhoto === true
                }
                onMemberChange={
                  canEdit && member
                    ? (field, value) =>
                        onChange?.(
                          "bundleProducts",
                          updateBundleMember(product, member.code, {
                            [field]: value,
                          }),
                        )
                    : undefined
                }
                onPointerDown={
                  canEdit
                    ? (event) => start(event, artwork, index, "move")
                    : undefined
                }
              />
            )}
            {canEdit && (
              <div className="product-artwork-chrome" data-export-hide="true">
                {allowPhotoOverflow && (artwork.type === "bundle-product" || extra) && (
                  <div className="cs-artwork-photo-buttons" role="group" aria-label={`${t("Photo size")} · ${label}`}>
                    {member && onEditPhoto && (
                      <button type="button" aria-label={`${t("Change image")}: ${label}`}
                        title={t("Change image")} onClick={() => onEditPhoto(artwork)}>
                        <EditorIcon name="image" />
                      </button>
                    )}
                    <button type="button" aria-label={`${t("Smaller photo")} · ${label}`}
                      title={t("Smaller photo")} onClick={event => resizePhoto(event, artwork, index, 1 / 1.10)}>−</button>
                    <button type="button" aria-label={`${t("Larger photo")} · ${label}`}
                      title={t("Larger photo")} onClick={event => resizePhoto(event, artwork, index, 1.10)}>+</button>
                  </div>
                )}
                <CornerHandles
                  label={`${t("Artwork")}: ${label}`}
                  className="product-artwork-resize"
                  onStart={(event) => start(event, artwork, index, "resize")}
                />
                <button
                  type="button"
                  className="product-artwork-remove"
                  aria-label={`${t("Remove artwork")}: ${label}`}
                  title={t("Remove artwork")}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => remove(event, artwork, index)}
                >
                  ×
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
