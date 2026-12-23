import type { Campaign, Product } from "../../domain/models";
import { request, resolveAsset } from "../../api/client";
import { z } from "zod";
import arieteLogo from "./brand-logos/ariete.png?inline";
import braunLogo from "./brand-logos/braun.svg?inline";
import dellLogo from "./brand-logos/dell.svg?inline";
import spawnLogo from "./brand-logos/spawn.svg?inline";
import dreameLogo from "./brand-logos/dreame.svg?inline";
import dysonLogo from "./brand-logos/dyson.svg?inline";
import electroluxLogo from "./brand-logos/electrolux.svg?inline";
import lgLogo from "./brand-logos/lg.svg?inline";
import mieleLogo from "./brand-logos/miele.svg?inline";
import remingtonLogo from "./brand-logos/remington.svg?inline";
import thrustmasterLogo from "./brand-logos/thrustmaster.png?inline";

const brochureBrandLogos: Readonly<Record<string, string>> = {
  GARMIN: "/brochure-presets/drilonin/brands/garmin.png",
  HUAWEI: "/brochure-presets/drilonin/brands/huawei.png",
  JBL: "/brochure-presets/drilonin/brands/jbl.png",
  RAPID: "/brochure-presets/drilonin/brands/rapid.png",
  SONY: "/brochure-presets/drilonin/brands/sony.png",
  TCL: "/brochure-presets/drilonin/brands/tcl.png",
};
export const BUILTIN_BRAND_LOGOS: Readonly<Record<string, string>> =
  Object.fromEntries(
    Object.entries({
      ARIETE: arieteLogo,
      AEG: "/brochure-presets/brands/aeg.png",
      FUJIFILM: "/brochure-presets/brands/fujifilm.png",
      GRUNDIG: "/brochure-presets/brands/grundig.png",
      ITD: "/brochure-presets/brands/itd.png",
      KARCHER: "/brochure-presets/brands/karcher.png",
      "KÄRCHER": "/brochure-presets/brands/karcher.png",
      NINTENDO: "/brochure-presets/brands/nintendo.png",
      NUTRIBULLET: "/brochure-presets/brands/nutribullet.png",
      "ORAL-B": "/brochure-presets/brands/oral-b.png",
      RAZER: "/brochure-presets/brands/razer.png",
      WHIRLPOOL: "/brochure-presets/brands/whirlpool.png",
      WHIRPOOL: "/brochure-presets/brands/whirlpool.png",
      BRAUN: braunLogo,
      DELL: dellLogo,
      SPAWN: spawnLogo,
      LG: lgLogo,
      DREAME: dreameLogo,
      DYSON: dysonLogo,
      ELECTROLUX: electroluxLogo,
      HIFUTURE: "/brochure-presets/brands/hifuture.png",
      KRUPS: "/brochure-presets/brands/krups.png",
      MIELE: mieleLogo,
      NINJA: "/brochure-presets/brands/ninja.png",
      REMINGTON: remingtonLogo,
      THRUSTMASTER: thrustmasterLogo,
      ROWENTA: "/brochure-presets/black-friday/images/p11-im6.webp",
      BEKO: "/api/assets/legacy/assets/brand-prepared/beko.png",
      FUEGO: "/api/assets/legacy/assets/brand-prepared/fuego.png",
      SAMSUNG: "/api/assets/legacy/assets/brand-prepared/samsung.png",
      CANDY: "/api/assets/legacy/assets/brand-prepared/candy.png",
      LENOVO: "/api/assets/legacy/assets/brand-prepared/lenovo.png",
      PHILIPS: "/api/assets/legacy/assets/brand-prepared/philips.png",
      ROBOROCK: "/api/assets/legacy/assets/brand-logos/roborock.svg",
      ...brochureBrandLogos,
      APPLE: "/api/assets/legacy/assets/brand-prepared/apple.png",
      BOSCH: "/api/assets/legacy/assets/brand-prepared/bosch.png",
      HP: "/api/assets/legacy/assets/brand-prepared/hp.png",
      XIAOMI: "/api/assets/legacy/assets/brand-prepared/xiaomi.png",
      TEFAL: "/api/assets/legacy/assets/brand-prepared/tefal.png",
      INSTA360: "/api/assets/legacy/assets/brand-prepared/insta360.png",
      LOGITECH: "/api/assets/legacy/assets/brand-prepared/logitech.png",
    }).map(([brand, path]) => [brand, resolveAsset(path)]),
  );
let sharedLogos: Record<string, string> = {};
let loading: Promise<Record<string, string>> | undefined;

const brandWords = (value: string) => value.toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const knownBrandNames = Object.keys(BUILTIN_BRAND_LOGOS).map(name => ({ name, words: brandWords(name) }));

export function brochureBrandName(product: Pick<Product, "brand" | "brochureBrandManual" | "excelSource"> & { name?: string }): string {
  const brand = product.brand?.trim() || "";
  if (brand || product.brochureBrandManual || product.excelSource?.sheetBrand?.trim())
    return brand;
  const catalogBrand = product.excelSource?.catalogBrand?.trim();
  if (catalogBrand || !product.excelSource?.preserveWorksheet) return catalogBrand || "";
  // Accessory compatibility describes another product's brand.
  const [description] = (product.name || "").split(/\b(?:for|p[eë]r|compatible with)\b/iu);
  const title = ` ${brandWords(description || "")} `;
  const matches = knownBrandNames.filter(({ words }) => title.includes(` ${words} `));
  return matches.length === 1 ? matches[0]!.name : "";
}

export function normalizeBrandLogoName(brand: unknown): string {
  return String(brand ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\s*([+&/])\s*/g, "$1")
    .toUpperCase();
}
export function rememberPreparedBrandLogo(brand: unknown, url: string): void {
  const path = url.startsWith("http") ? new URL(url).pathname : url;
  if (
    brand &&
    /^\/api\/(?:assets\/[a-f0-9-]{36}|brand-logos\/[a-f0-9]{64}\.png)$/.test(
      path,
    )
  )
    sharedLogos[normalizeBrandLogoName(brand)] = url;
}
export function loadPreparedBrandLogos(): Promise<Record<string, string>> {
  loading ??= request("/api/brand-logos", z.record(z.string(), z.string()))
    .then((logos) => {
      sharedLogos = { ...logos, ...sharedLogos };
      return sharedLogos;
    })
    .catch(() => {
      loading = undefined;
      return sharedLogos;
    });
  return loading;
}
export function brandLogoFor(
  campaign: Pick<Campaign, "brandLogos" | "brochureReferenceDesign"> | null | undefined,
  brand: unknown,
): string {
  const key = normalizeBrandLogoName(brand);
  const preferred = campaign?.brochureReferenceDesign?.startsWith("drilonin-")
    ? brochureBrandLogos[key]
    : undefined;
  const savedKey = Object.keys(campaign?.brandLogos || {}).find(
    (name) => normalizeBrandLogoName(name) === key,
  );
  if (savedKey !== undefined && campaign?.brandLogos?.[savedKey]?.trim()) {
    const saved = campaign!.brandLogos![savedKey] ?? "";
    if (preferred && /\/legacy\/assets\/brand-prepared\/tcl\.png$/.test(saved))
      return preferred;
    return brochureBrandLogoSource(saved);
  }
  return preferred ?? sharedLogos[key] ?? BUILTIN_BRAND_LOGOS[key] ?? "";
}

export function brochureBrandLogoSource(source: string) {
  return /\/assets\/brand-logos\/lg\.svg(?:[?#].*)?$/i.test(source) ? lgLogo : source;
}
