import React from "react";
import { driloninDesign } from "./driloninPresets";
import type { Campaign } from "../../domain/models";
import type { BackgroundPage } from "./pageBackground";
import { BrochureRotationContext } from "./brochureRotation";
import {
  brochureFormatFrameStyle,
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
  const reflowReferencePage = reference &&
    format.id === DEFAULT_BROCHURE_FORMAT &&
    (kind === "cover" || kind === "stores" || kind === "product");
  const referenceRatio =
    campaign.brochureReferenceDesign === "drilonin-shtator" && !reflowReferencePage
      ? 297 / 420
      : 1080 / 1350;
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
      <div className="brochure-format-content">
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
