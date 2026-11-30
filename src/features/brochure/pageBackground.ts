import type {
  Campaign,
  Product,
  PageLayout,
  Gradient,
} from "../../domain/models";
import { coverProducts, splitPages } from "./campaignPages";
import {
  backgroundReadability,
  readableForeground,
  blendBackgroundColors,
} from "./backgroundContrast";
import type { BackgroundContext } from "./backgroundContrast";
export const BACKGROUND_PRESETS = [
  { label: "NEPTUN Blue", color: "#1c4075" },
  { label: "Soft gray", color: "#f1f2f4" },
  { label: "Deep navy", color: "#173b63" },
  { label: "Ocean", color: "#1680a8" },
  { label: "Sky", color: "#d8edf7" },
  { label: "Mint", color: "#dcefe4" },
  { label: "Sand", color: "#f4ead7" },
  { label: "Blush", color: "#f5e4e1" },
  { label: "Lavender", color: "#e8e2f4" },
  { label: "Charcoal", color: "#303944" },
];
export type BackgroundPage = Pick<
  PageLayout,
  "backgroundColor" | "backgroundGradient" | "backgroundImage"
>;
export function validBackgroundColor(value: unknown): string {
  return typeof value === "string" &&
    /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value)
    ? value.toLowerCase()
    : "";
}
export function validBackgroundGradient(value: unknown): Gradient | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("from" in value) ||
    !("to" in value) ||
    !("angle" in value)
  )
    return null;
  const from = validBackgroundColor(value.from);
  const to = validBackgroundColor(value.to);
  const angle = Number(value.angle);
  return from && to && Number.isFinite(angle)
    ? { from, to, angle: Math.max(0, Math.min(360, angle)) }
    : null;
}
export function validBackgroundImage(value: unknown): string {
  return typeof value === "string" &&
    /^(?:data:image\/(?:png|jpe?g|webp|gif|avif|svg\+xml)(?:;base64,|,)|https?:\/\/|\/(?!\/))/i.test(
      value,
    )
    ? value
    : "";
}
function backgroundSource(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
) {
  if (
    kind === "product" &&
    page &&
    (validBackgroundColor(page.backgroundColor) ||
      validBackgroundGradient(page.backgroundGradient) ||
      validBackgroundImage(page.backgroundImage))
  )
    return {
      color: page.backgroundColor,
      gradient: page.backgroundGradient,
      image: page.backgroundImage,
    };
  const prefix =
    kind === "cover" || kind === "stores" || kind === "back" ? kind : "product";
  const source = {
    color: campaign[`${prefix}BackgroundColor`],
    gradient: campaign[`${prefix}BackgroundGradient`],
    image: campaign[`${prefix}BackgroundImage`],
  };
  // Earlier clean presets inherited the reference's texture. Resolve only that
  // exact old default to solid black; deliberate page/background edits survive.
  if (
    (campaign.brochurePresetId === "neptun-black-collection" ||
      campaign.brochureReferenceDesign === "black-collection") &&
    source.color?.toLowerCase() === "#111213" &&
    source.image === "/brochure-presets/black-friday/background.webp" &&
    !validBackgroundGradient(source.gradient)
  )
    return { color: "#000000", gradient: null, image: "" };
  return source;
}
export function pageBackgroundImage(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
) {
  return validBackgroundImage(backgroundSource(campaign, kind, page).image);
}
export function pageBackgroundGradient(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
) {
  const source = backgroundSource(campaign, kind, page);
  return validBackgroundImage(source.image)
    ? null
    : validBackgroundGradient(source.gradient);
}
export function pageBackgroundColor(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
) {
  return (
    validBackgroundColor(backgroundSource(campaign, kind, page).color) ||
    (kind === "cover" ? "#1c4075" : "")
  );
}
export function pageBackgroundFill(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
) {
  const image = pageBackgroundImage(campaign, kind, page);
  if (image)
    return `url(${JSON.stringify(image)}) center / cover no-repeat ${pageBackgroundColor(campaign, kind, page) || "#245b89"}`;
  const gradient = pageBackgroundGradient(campaign, kind, page);
  if (gradient)
    return `linear-gradient(${gradient.angle}deg, ${gradient.from}, ${gradient.to})`;
  if (
    kind === "cover" &&
    campaign.coverTemplate === "redBlue" &&
    !validBackgroundColor(campaign.coverBackgroundColor)
  )
    return '#0869b5 url("/cover-backgrounds/red-blue.svg") center / cover no-repeat';
  return pageBackgroundColor(campaign, kind, page);
}
export function pageBackgroundContrastColor(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
) {
  const gradient = pageBackgroundGradient(campaign, kind, page);
  if (!gradient) return pageBackgroundColor(campaign, kind, page);
  return blendBackgroundColors(gradient.from, gradient.to, 0.5);
}
export function lightBackground(value: unknown) {
  const hex = validBackgroundColor(value);
  if (!hex) return false;
  return readableForeground(hex) !== "#ffffff";
}
export function pageImageBackgroundContext(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
): BackgroundContext {
  const color =
    pageBackgroundColor(campaign, kind, page) ||
    (kind === "cover"
      ? "#1c4075"
      : campaign.theme === "light"
        ? kind === "stores"
          ? "#e4e4e4"
          : "#f1f2f4"
        : "#245b89");
  const image = pageBackgroundImage(campaign, kind, page);
  if (image) return { kind: "image", color, image };
  const gradient = pageBackgroundGradient(campaign, kind, page);
  return gradient ? { kind: "gradient", gradient } : { kind: "solid", color };
}
export function pageBackgroundReadability(
  campaign: Partial<Campaign>,
  kind: string,
  page?: BackgroundPage,
) {
  const context = pageImageBackgroundContext(campaign, kind, page);
  // This bundled back-page artwork uses the original white lettering throughout.
  // Other uploaded images still receive contrast surfaces automatically.
  if (
    kind === "stores" &&
    context.kind === "image" &&
    context.image === "/brochure-presets/unified/stores-background.svg"
  )
    return backgroundReadability({ kind: "solid", color: "#1c4075" });
  if (
    context.kind === "gradient" &&
    context.gradient.from.toLowerCase() === "#234173" &&
    context.gradient.to.toLowerCase() === "#86b3de"
  )
    return backgroundReadability({
      kind: "solid",
      color: context.gradient.from,
    });
  return backgroundReadability(context);
}
export function productImageBackgroundContext(
  campaign: Campaign,
  product: Product,
) {
  if (
    coverProducts(campaign).some(
      (item) => String(item.code) === String(product.code),
    )
  )
    return pageImageBackgroundContext(campaign, "cover");
  const page = splitPages(campaign).find((item) =>
    item.products.some((entry) => String(entry.code) === String(product.code)),
  );
  return pageImageBackgroundContext(campaign, "product", page);
}
