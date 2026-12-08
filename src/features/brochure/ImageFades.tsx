import React, { useState } from "react";
import { t } from "./i18n";
import { ColorField } from "./ColorField";
import { LayerOpacityControl } from "./LayerOpacityControl";

const zones = [
  ["top left", "Top left", "↖"],
  ["top", "Top", "↑"],
  ["top right", "Top right", "↗"],
  ["left", "Left", "←"],
  ["right", "Right", "→"],
  ["bottom left", "Bottom left", "↙"],
  ["bottom", "Bottom", "↓"],
  ["bottom right", "Bottom right", "↘"],
] as const;
type Zone = (typeof zones)[number][0];
type Fade = { color: string; opacity: number; reach: number };
export type ImageFades = Partial<Record<Zone, Fade>>;
const shadow: Fade = { color: "#000000", opacity: 0.55, reach: 45 };

export function FadeLayers({ fades }: { fades?: ImageFades }) {
  if (!fades) return null;
  return (
    <>
      {zones.map(([zone]) => {
        const fade = fades[zone];
        if (!fade || !/^#[a-f0-9]{6}([a-f0-9]{2})?$/i.test(fade.color))
          return null;
        const edge = {
          top: "bottom",
          left: "right",
          right: "left",
          bottom: "top",
        }[zone as "top" | "left" | "right" | "bottom"];
        const colors = fade.color + ", " + fade.color.slice(0, 7) + "00";
        const reach = fade.reach + "%";
        return (
          <span
            key={zone}
            aria-hidden="true"
            className="page-banner-image-overlay"
            style={{
              opacity: fade.opacity,
              backgroundImage: edge
                ? "linear-gradient(to " +
                  edge +
                  ", " +
                  colors +
                  " " +
                  reach +
                  ")"
                : "radial-gradient(ellipse " +
                  reach +
                  " " +
                  reach +
                  " at " +
                  zone +
                  ", " +
                  colors +
                  ")",
            }}
          />
        );
      })}
    </>
  );
}

export function FadePicker({
  fades = {},
  onChange,
}: {
  fades?: ImageFades;
  onChange: (value: ImageFades) => void;
}) {
  const [selected, select] = useState<Zone>(
    () => zones.find(([zone]) => fades[zone])?.[0] ?? "bottom",
  );
  const current = fades[selected];
  const label = zones.find(([zone]) => zone === selected)![1];
  function patch(change: Partial<Fade>) {
    onChange({ ...fades, [selected]: { ...shadow, ...current, ...change } });
  }
  return (
    <div className="np-fade-picker">
      <div
        className="np-fade-map"
        role="group"
        aria-label={t("Edges and corners")}
      >
        {zones.map(([zone, name, arrow]) => (
          <button
            type="button"
            key={zone}
            title={t(name)}
            aria-label={t(name)}
            data-current={zone === selected}
            aria-pressed={Boolean(fades[zone])}
            onClick={() => {
              select(zone);
              if (!fades[zone])
                onChange({ ...fades, [zone]: current ?? shadow });
            }}
          >
            {arrow}
            {fades[zone] && <i style={{ background: fades[zone]?.color }} />}
          </button>
        ))}
      </div>
      <div className="np-fade-settings">
        <b>{t(label)}</b>
        {current ? (
          <>
            <ColorField
              label={t("Color")}
              value={current.color}
              onChange={(color) => patch({ color })}
            />
            <LayerOpacityControl
              label={t("Overlay opacity")}
              value={current.opacity}
              onChange={(opacity) => patch({ opacity })}
            />
            <label>
              {t("Fade distance")} · {current.reach}%
              <input
                type="range"
                min="5"
                max="100"
                value={current.reach}
                onChange={(event) =>
                  patch({ reach: Number(event.target.value) })
                }
              />
            </label>
            <div className="np-overlay-help">
              <button type="button" onClick={() => patch(shadow)}>
                {t("Soft shadow")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = { ...fades };
                  delete next[selected];
                  onChange(next);
                  select(zones.find(([zone]) => next[zone])?.[0] ?? "bottom");
                }}
              >
                {t("Remove")}
              </button>
            </div>
          </>
        ) : (
          <span>{t("Select one or more arrows to add a fade.")}</span>
        )}
      </div>
    </div>
  );
}

// Store a separate rendered photo so the same pixels appear in every product
// placement and export. The original remains available among the photo choices.
export async function fadePhoto(blob: Blob, fades: ImageFades) {
  const image = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  const w = (canvas.width = image.width),
    h = (canvas.height = image.height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  image.close();
  ctx.globalCompositeOperation = "source-atop";
  ctx.scale(w, h);
  for (const [zone] of zones) {
    const fade = fades[zone];
    if (!fade) continue;
    const x = Number(zone.includes("right")),
      y = Number(zone.includes("bottom"));
    const radius = fade.reach / 100;
    const gradient = zone.includes(" ")
      ? ctx.createRadialGradient(x, y, 0, x, y, radius)
      : ctx.createLinearGradient(
          x,
          y,
          x + (zone === "left" ? radius : -x * radius),
          y + (zone === "top" ? radius : -y * radius),
        );
    gradient.addColorStop(0, fade.color);
    gradient.addColorStop(1, fade.color.slice(0, 7) + "00");
    ctx.globalAlpha = fade.opacity;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1, 1);
  }
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (result) =>
        result
          ? resolve(new File([result], "photo.png", { type: "image/png" }))
          : reject(new Error(t("Could not read this image."))),
      "image/png",
    ),
  );
}
