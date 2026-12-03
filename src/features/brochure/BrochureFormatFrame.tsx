import React from "react";
import { driloninDesign } from "./driloninPresets";
import type { Campaign } from "../../domain/models";
import type { BackgroundPage } from "./pageBackground";
import { BrochureRotationContext } from "./brochureRotation";
import {
  brochureFormatFrameStyle,
  BROCHURE_LAYOUT_WIDTH,
  CANONICAL_BROCHURE_RATIO,
  DEFAULT_BROCHURE_FORMAT,
  resolveBrochureFormat,
} from "./brochureFormat";
import {
  lightBackground,
  pageBackgroundColor,
  pageBackgroundContrastColor,
  pageBackgroundFill,
  pageBackgroundImage,
} from "./pageBackground";

// Fit fixed artwork to its authored ratio. Every page in a default 4:5
// brochure uses the same content width, including grids with resized cards.
export function BrochureFormatFrame({
  campaign,
  page,
  kind,
  children,
}: {
  campaign: Partial<Campaign>;
  page?: BackgroundPage & { index?: number; fitProductRows?: boolean };
  kind: string;
  children: React.ReactNode;
}) {
  const blackFriday =
    campaign.brochurePresetId === "neptun-black-friday" ||
    campaign.brochureReferenceDesign === "black-friday" ||
    campaign.brochurePresetId === "neptun-black-collection" ||
    campaign.brochureReferenceDesign === "black-collection";
  const reference = driloninDesign(campaign);
  const format = resolveBrochureFormat(campaign);
  const fixedLayout = campaign.brochureWorkflowVersion === 1;
  const frame = React.useRef<HTMLElement>(null);
  const [scale, setScale] = React.useState(1);
  React.useLayoutEffect(() => {
    const element = frame.current;
    if (!element || !fixedLayout) return;
    const update = (width: number) => {
      if (width > 0) setScale(width / BROCHURE_LAYOUT_WIDTH);
    };
    const measure = () => update(parseFloat(getComputedStyle(element).width));
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) update(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [fixedLayout]);
  const reflowReferencePage = reference &&
    format.id === DEFAULT_BROCHURE_FORMAT &&
    (kind === "cover" || kind === "stores" || kind === "product");
  const referenceRatio =
    campaign.brochureReferenceDesign === "drilonin-shtator" && !reflowReferencePage
      ? 297 / 420
      : 1080 / 1350;
  const contentRatio = blackFriday ? 297 / 420 : reference ? referenceRatio : CANONICAL_BROCHURE_RATIO;
  const contentWidth = BROCHURE_LAYOUT_WIDTH * Math.min(1, contentRatio / format.ratio);
  const color = pageBackgroundContrastColor(campaign, kind, page);
  const light = color ? lightBackground(color) : campaign.theme === "light";
  const image = pageBackgroundImage(campaign, kind, page);
  const fallback =
    kind === "stores" && light ? "#e4e4e4" : light ? "#f1f2f4" : "#1c4075";
  const fill =
    (image
      ? pageBackgroundColor(campaign, kind, page)
      : pageBackgroundFill(campaign, kind, page)) || fallback;
  return (
    <section
      ref={frame}
      className={`brochure-format-frame brochure-output-page ${blackFriday ? "black-friday-format" : ""} ${light ? "light" : "blue"}`}
      style={{
        ...brochureFormatFrameStyle(campaign),
        ...(blackFriday || reference
          ? {
              "--brochure-format-content-width": `${Math.min(1, (blackFriday ? 297 / 420 : referenceRatio) / format.ratio) * 100}%`,
              ...(reference
                ? { "--brochure-content-aspect": referenceRatio }
                : {}),
            }
          : {}),
        background: fill,
        ...(campaign.pricePalette
          ? {
              "--brochure-price-red": campaign.pricePalette.red,
              "--brochure-price-blue": campaign.pricePalette.blue,
              "--brochure-price-blue-band": campaign.pricePalette.blueBand,
              "--brochure-price-saving": campaign.pricePalette.saving,
            }
          : {}),
      }}
    >
      {image && (
        <img
          className="brochure-format-background-image"
          src={image}
          alt=""
          aria-hidden="true"
        />
      )}
      <div
        className="brochure-format-content"
        style={fixedLayout ? {
          // Preview zoom scales the finished page at the same layout width used by PDF and PNG.
          width: contentWidth,
          transform: `translate(-50%, -50%) scale(${scale})`,
        } : undefined}
      >
        <BrochureRotationContext.Provider
          value={{
            pageKey: page?.index == null ? kind : `${kind}-${page.index}`,
            rotations: campaign.brochureElementRotations,
            offsets: campaign.brochureElementOffsets,
          }}
        >
          {children}
        </BrochureRotationContext.Provider>
      </div>
    </section>
  );
}
