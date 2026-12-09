import React from "react";
import { FadeLayers, FadePicker } from "./ImageFades";
import type { Artwork } from "../../domain/models";
import { ColorField } from "./ColorField";
import { t } from "./i18n";
import { FileUpload } from "../../components/FileUpload";
import { EditorIcon } from "./EditorIcon";
import { LayerOpacityControl } from "./LayerOpacityControl";
import { bannerFillStyle, bannerImageOverlayStyle } from "./pageBanners";
import { readBrochureImage as readImage } from "./brochureDraftImages";
import { neptunProductUrl } from "../products/productUrls";
import "../../styles/page-banners.css";

type OverlayFrame = NonNullable<Artwork["overlayFrame"]>;
const fullFrame: OverlayFrame = { x: 0, y: 0, width: 100, height: 100 };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
function frameStyle(frame?: OverlayFrame) {
  if (!frame) return {};
  return {
    inset: "auto",
    left: frame.x + "%", top: frame.y + "%",
    width: frame.width + "%", height: frame.height + "%",
  };
}

export function ImageOverlay({ artwork }: { artwork: Pick<Artwork, "bannerOverlay" | "overlayFrame" | "imageFades"> }) {
  const overlay = artwork.bannerOverlay;
  if (!overlay) return <FadeLayers fades={artwork.imageFades} />;
  return (<>
    <span className="page-banner-image-overlay" data-overlay-type={overlay.type}
      style={{ ...bannerImageOverlayStyle(overlay), ...frameStyle(artwork.overlayFrame) }}
      aria-hidden="true">
      {overlay.type === "image" && overlay.image && <img src={overlay.image} alt="" draggable={false} />}
    </span>
    <FadeLayers fades={artwork.imageFades} />
  </>);
}

function OverlayPreview({ artwork, onChange, cover }: {
  artwork: Artwork;
  onChange: (change: Partial<Artwork>) => void;
  cover: boolean;
}) {
  const frame = artwork.overlayFrame ?? fullFrame;
  const drag = React.useRef<{ id: number; x: number; y: number; start: OverlayFrame } | null>(null);
  const [draft, setDraft] = React.useState<OverlayFrame>();
  const active = draft ?? frame;
  const move = (start: OverlayFrame, dx: number, dy: number) => ({
    ...start,
    x: clamp(Math.round(start.x + dx), 5 - start.width, 95),
    y: clamp(Math.round(start.y + dy), 5 - start.height, 95),
  });
  function coords(event: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    return move(d.start, 100 * (event.clientX - d.x) / rect.width, 100 * (event.clientY - d.y) / rect.height);
  }
  function clear() { drag.current = null; setDraft(undefined); }
  return (
    <>
      <div className="banner-image-settings-preview" data-cover={cover || undefined}
        role="group" tabIndex={0} aria-label={t("Move overlay")}
        onPointerDown={(event) => {
          if (event.button !== 0 || drag.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: frame };
        }}
        onPointerMove={(event) => { const next = coords(event); if (next) setDraft(next); }}
        onPointerUp={(event) => {
          const next = coords(event);
          if (!next) return;
          clear();
          if (next.x !== frame.x || next.y !== frame.y) onChange({ overlayFrame: next });
        }}
        onPointerCancel={clear} onLostPointerCapture={clear}
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
          event.preventDefault();
          event.stopPropagation();
          const step = event.shiftKey ? 10 : 1;
          onChange({ overlayFrame: move(frame, event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0,
            event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0) });
        }}>
        <BannerImage artwork={{ ...artwork, overlayFrame: active }} />
        <span className="np-overlay-outline" style={frameStyle(active)} aria-hidden="true" />
      </div>
      <div className="np-overlay-help">
        <span>{t("Drag the layer in the preview.")}</span>
        <button type="button" onClick={() => onChange({ overlayFrame: fullFrame })}>{t("Reset position and size")}</button>
      </div>
      <div className="np-overlay-size">
        {(["width", "height"] as const).map((key) => (
          <label key={key}>{t(key === "width" ? "Width" : "Height")} · {active[key]}%
            <input type="range" min={5} max={200} value={active[key]}
              onChange={(event) => {
                const size = Number(event.target.value);
                const axis = key === "width" ? "x" : "y";
                onChange({ overlayFrame: { ...frame, [key]: size, [axis]: clamp(Math.round(frame[axis] + (frame[key] - size) / 2), 5 - size, 95) } });
              }} />
          </label>
        ))}
      </div>
    </>
  );
}

export function BannerImage({ artwork, enableProductLink = false, children, ...frame }: {
  artwork: Artwork;
  enableProductLink?: boolean;
  children?: React.ReactNode;
} & Pick<React.HTMLAttributes<HTMLSpanElement>, "style" | "onPointerDown" | "title">) {
  const link = enableProductLink && neptunProductUrl(artwork.bannerProductLink?.url);
  return (
    <span className="page-banner-image" {...frame}>
      <img
        src={artwork.image}
        alt={artwork.name || t("Image banner")}
        draggable={false}
        style={{
          width: "100%",
          height: "100%",
          objectFit: artwork.imageFit || "cover",
        }}
      />
      <ImageOverlay artwork={artwork} />
      {link && (
        <a
          className="page-banner-product-link"
          data-banner-product-link={artwork.bannerProductLink?.area || "whole"}
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("View banner product at Neptun")}
        />
      )}
      {children}
    </span>
  );
}

/** Image effects are separate from the original banner and can always be removed. */
export function BannerImageFields({
  artwork,
  onChange,
  coverBackground = false,
}: {
  artwork: Artwork;
  onChange: (change: Partial<Artwork>) => void;
  coverBackground?: boolean;
}) {
  const overlay = artwork.bannerOverlay;
  function update(change: Partial<NonNullable<Artwork["bannerOverlay"]>>) {
    onChange({
      bannerOverlay: {
        type: "color",
        color: "#000000",
        opacity: 0.4,
        ...overlay,
        ...change,
      },
    });
  }
  return (
    <fieldset className="banner-image-settings">
      <legend>
        <EditorIcon name="layers" /> {t(coverBackground ? "Cover image overlay" : "Banner image overlay")}
      </legend>
      <div
        className="banner-overlay-types"
        role="group"
        aria-label={t("Overlay style")}
      >
        {(["none", "color", "gradient", "image"] as const).map((type) => (
          <button
            type="button"
            key={type}
            aria-pressed={type === "none" ? !overlay && !Object.keys(artwork.imageFades ?? {}).length : overlay?.type === type}
            onClick={() =>
              type === "none"
                ? onChange({ bannerOverlay: undefined, overlayFrame: undefined, imageFades: undefined })
                : update({ type })
            }
          >
            <i className={`banner-overlay-sample ${type}`} aria-hidden="true" />
            {t(
              {
                none: "No overlay",
                color: "Color",
                gradient: "Gradient",
                image: "Image",
              }[type],
            )}
          </button>
        ))}
      </div>
      <details className="np-fade-panel" open={Boolean(Object.keys(artwork.imageFades ?? {}).length) || undefined}>
        <summary>{t("Edges and corners")} · {t("Soft shadow")}</summary>
        <div className="banner-image-settings-preview" data-cover={coverBackground || undefined} style={{ cursor: "default", touchAction: "auto" }}>
          <BannerImage artwork={artwork} />
        </div>
        <FadePicker fades={artwork.imageFades} onChange={(imageFades) => onChange({ imageFades })} />
      </details>
      {overlay && (
        <>
          <OverlayPreview artwork={artwork} onChange={onChange} cover={coverBackground} />
          {overlay.type !== "image" && (
            <div className="banner-overlay-colors">
              <label>
                {t(
                  overlay.type === "gradient"
                    ? "Gradient start"
                    : "Overlay color",
                )}
                <ColorField
                  label={t("Overlay color")}
                  value={overlay.color || "#000000"}
                  onChange={(color) => update({ color })}
                />
              </label>
              {overlay.type === "gradient" && (
                <label>
                  {t("Gradient end")}
                  <ColorField
                    label={t("Gradient end")}
                    value={overlay.endColor || "#00000000"}
                    onChange={(endColor) => update({ endColor })}
                  />
                </label>
              )}
            </div>
          )}
          {overlay.type === "gradient" && (
            <div className="np-overlay-direction">
              {[90, 180, 270, 0].map((angle, index) => (
                <button type="button" key={angle} aria-pressed={(overlay.angle ?? 180) === angle}
                  aria-label={t("Gradient direction") + " " + angle + "°"} onClick={() => update({ angle })}>
                  {["→", "↓", "←", "↑"][index]}
                </button>
              ))}
            <label className="banner-overlay-angle">
              {t("Gradient direction")}
              <input
                type="number"
                aria-label={t("Gradient direction")}
                min="0"
                max="360"
                step="15"
                value={overlay.angle ?? 180}
                onChange={(event) =>
                  update({
                    angle: Math.min(
                      360,
                      Math.max(0, Number(event.target.value) || 0),
                    ),
                  })
                }
              />
              <small>°</small>
            </label>
            </div>
          )}
          {overlay.type === "image" && (
            <FileUpload
              accept="image/*"
              aria-label={t("Upload overlay image")}
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                if (
                  !file.type.startsWith("image/") ||
                  file.size > 12 * 1024 * 1024
                )
                  throw Error(t("Choose an image under 12 MB."));
                update({ image: await readImage(file) });
              }}
            >
              <EditorIcon name="image" />{" "}
              {t(
                overlay.image
                  ? "Replace overlay image"
                  : "Upload overlay image",
              )}
            </FileUpload>
          )}
          <LayerOpacityControl
            label={t("Overlay opacity")}
            value={overlay.opacity ?? 0.4}
            onChange={(opacity) => update({ opacity })}
          />
          {!coverBackground && (
            <p>{t("The overlay changes only this banner. The original image is preserved.")}</p>
          )}
        </>
      )}
    </fieldset>
  );
}

export function PageBannerFields({
  artwork,
  onChange,
}: {
  artwork: Artwork;
  onChange: (change: Partial<Artwork>) => void;
}) {
  return (
    <span className="page-banner-fields">
      <ColorField
        compact
        label={t("Banner background")}
        value={artwork.backgroundColor || "#00000000"}
        onChange={(backgroundColor) => onChange({ backgroundColor, bannerGradient: undefined, bannerFillOpacity: undefined })}
      />
      <button
        type="button"
        className="page-banner-transparent"
        aria-label={t("Transparent banner background")}
        title={t("Transparent banner background")}
        aria-pressed={
          !artwork.backgroundColor ||
          /^#[0-9a-f]{6}00$/i.test(artwork.backgroundColor)
        }
        onClick={() => onChange({ backgroundColor: "#00000000", bannerGradient: undefined, bannerFillOpacity: undefined })}
      >
        ∅
      </button>
      {(["width", "height"] as const).map((key) => (
        <label
          key={key}
          title={t(key === "width" ? "Banner width" : "Banner height")}
        >
          <span>{key === "width" ? "W" : "H"}</span>
          <input
            type="number"
            min="1"
            max="100"
            step=".5"
            aria-label={t(key === "width" ? "Banner width" : "Banner height")}
            value={artwork[key] || 7}
            onChange={(event) =>
              onChange({
                [key]: Math.max(
                  1,
                  Math.min(100, Number(event.target.value) || 1),
                ),
              })
            }
          />
          <small>%</small>
        </label>
      ))}
    </span>
  );
}

export function BannerFillFields({ artwork, onChange }: {
  artwork: Artwork;
  onChange: (changes: Partial<Artwork>) => void;
}) {
  const gradient = artwork.bannerGradient;
  const clear = !artwork.backgroundColor || /^#[a-f0-9]{6}00$/i.test(artwork.backgroundColor);
  const mode = gradient ? "gradient" : clear ? "none" : "color";
  const start = clear && !gradient ? "#205184" : artwork.backgroundColor;
  return (
    <fieldset className="banner-image-settings">
      <legend>{t("Banner background")}</legend>
      <div className="banner-overlay-types" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {(["none", "color", "gradient"] as const).map(type => (
          <button key={type} type="button" aria-pressed={mode === type}
            onClick={() => onChange({
              backgroundColor: type === "none" ? "#00000000" : start,
              bannerGradient: type === "gradient" ? gradient ?? { endColor: "#37b9e9", angle: 90 } : undefined,
              bannerFillOpacity: type === "none" ? undefined : artwork.bannerFillOpacity,
            })}>
            <i className={`banner-overlay-sample ${type}`} aria-hidden="true" />
            {t(type === "none" ? "Transparent" : type === "color" ? "Solid color" : "Gradient")}
          </button>
        ))}
      </div>
      {mode !== "none" && <>
        <div className="banner-image-settings-preview" style={{ height: 52, cursor: "default" }}>
          <div style={{ height: "100%", background: bannerFillStyle(artwork) }} />
        </div>
        <div className="banner-overlay-colors">
          <label>{t(gradient ? "Gradient start" : "Background color")}
            <ColorField label={t(gradient ? "Gradient start" : "Background color")} value={start}
              onChange={backgroundColor => onChange({ backgroundColor })} />
          </label>
          {gradient && <label>{t("Gradient end")}
            <ColorField label={t("Gradient end")} value={gradient.endColor}
              onChange={endColor => onChange({ bannerGradient: { ...gradient, endColor } })} />
          </label>}
        </div>
        {gradient && <div className="np-overlay-direction">
          {[90, 180, 270, 0].map((angle, index) => (
            <button type="button" key={angle} aria-pressed={gradient.angle === angle}
              aria-label={t("Gradient direction") + " " + angle + "°"}
              onClick={() => onChange({ bannerGradient: { ...gradient, angle } })}>
              {["→", "↓", "←", "↑"][index]}
            </button>
          ))}
          <label className="banner-overlay-angle">{t("Gradient direction")}
            <input type="number" min={0} max={360} value={gradient.angle}
              onChange={event => onChange({ bannerGradient: { ...gradient, angle: clamp(Number(event.target.value), 0, 360) } })} />°
          </label>
        </div>}
        <LayerOpacityControl label={t("Opacity")} value={artwork.bannerFillOpacity ?? 1}
          onChange={bannerFillOpacity => onChange({ bannerFillOpacity })} />
      </>}
    </fieldset>
  );
}
