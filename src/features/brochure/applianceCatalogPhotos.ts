import { resolveAsset } from "../../api/client";
import type { Product } from "../../domain/models";
import { catalogByCodes } from "../products/products.api";
import { importCode } from "./productBundles";
import { normalize } from "./utils";

export function isCatalogAppliance(product: Product) {
  const identity = normalize(
    [
      product.categoryPath,
      product.subcategory,
      product.category,
      product.name,
    ].join(" "),
  );
  if (
    /\b(?:montu\w*|inkaso\w*|integru\w*|incaso\w*|built[ -]?in|integrat\w*|mini[ -]?(?:furr\w*|oven\w*|shporet\w*|cooker\w*))\b/.test(
      identity,
    )
  )
    return false;
  return /\b(?:rr[o0]balar\w*|rrobathar\w*|rrobatar\w*|enelar\w*|shporet\w*|washing[ -]+machines?|washers?|washer[ -]dryers?|(?:tumble[ -]+|laundry[ -]+|clothes[ -]+)dryers?|dishwashers?|(?:free[ -]?standing[ -]+)(?:cookers?|ranges?|stoves?))\b/.test(
    identity,
  );
}

// Keep the existing category helper available to older integrations.
export const prefersAngledCatalogPhoto = isCatalogAppliance;

/** A whole cabinet shows a continuous, slanted base against its studio backdrop. */
export function angledApplianceScore(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  view: "front" | "angled" = "angled",
) {
  if (width < 30 || height < 30 || pixels.length !== width * height * 4)
    return 0;
  const corners = [0, width - 1, width * (height - 1), width * height - 1].map(
    (pixel) => pixel * 4,
  );
  const transparent =
    corners.filter((offset) => pixels[offset + 3]! < 80).length >= 3;
  const channels = [0, 1, 2];
  const backdrop = channels.map(
    (channel) =>
      corners
        .map((offset) => pixels[offset + channel]!)
        .sort((a, b) => a - b)[2]!,
  );
  const contrast = (offset: number) =>
    Math.max(
      Math.abs(pixels[offset]! - backdrop[0]!),
      Math.abs(pixels[offset + 1]! - backdrop[1]!),
      Math.abs(pixels[offset + 2]! - backdrop[2]!),
    );
  if (
    !transparent &&
    (Math.min(...backdrop) < 167 ||
      corners.filter((offset) => contrast(offset) <= 15).length < 3)
  )
    return 0;

  const columns = Array.from({ length: width }, (_, x) => {
    let top = height;
    let bottom = -1;
    let count = 0;
    for (let y = 0; y < height; y++) {
      const offset = (y * width + x) * 4;
      if (pixels[offset + 3]! < 100 || (!transparent && contrast(offset) < 9))
        continue;
      top = Math.min(top, y);
      bottom = y;
      count++;
    }
    return { x, top, bottom, count };
  });
  const body = columns.filter(
    ({ count }) => count >= Math.max(4, height * 0.1),
  );
  if (!body.length) return 0;
  const left = body[0]!.x;
  const right = body.at(-1)!.x;
  const cabinetWidth = right - left + 1;
  const cabinetHeight =
    Math.max(...body.map(({ bottom }) => bottom)) -
    Math.min(...body.map(({ top }) => top)) +
    1;
  const aspect = cabinetWidth / cabinetHeight;
  const coverage =
    body.reduce((sum, { count }) => sum + count, 0) /
    (cabinetWidth * cabinetHeight);
  if (
    cabinetHeight < height * 0.53 ||
    cabinetWidth < width * 0.32 ||
    aspect < 0.45 ||
    aspect > 1.02 ||
    coverage < 0.8
  )
    return 0;

  const samples = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map(
    (fraction) => {
      const x = Math.round(left + (right - left) * fraction);
      const slice = columns.slice(x - 1, x + 2);
      const middle = (field: "top" | "bottom") =>
        slice.map((column) => column[field]).sort((a, b) => a - b)[1]!;
      return { top: middle("top"), bottom: middle("bottom") };
    },
  );
  const top = samples.map((value) => value.top);
  if (Math.max(...top) - Math.min(...top) > cabinetHeight * 0.15) return 0;
  const base = samples.slice(2, 8).map((value) => value.bottom);
  if (view === "front") {
    const spread = (values: number[]) => (Math.max(...values) - Math.min(...values)) / cabinetHeight;
    const tilt = Math.max(spread(top), spread(base));
    if (tilt > 0.025 || coverage < 0.88) return 0;
    return coverage - tilt - Math.abs(aspect - 0.71) * 0.4;
  }
  const rise = base.at(-1)! - base[0]!;
  if (Math.abs(rise) / cabinetWidth < 0.024) return 0;
  const direction = Math.sign(rise);
  const steps = base
    .slice(1)
    .map((value, index) => (value - base[index]!) * direction);
  if (
    steps.filter((step) => step > 0).length < 3 ||
    steps.some((step) => step < -cabinetHeight * 0.025)
  )
    return 0;
  // Prefer the front-left composition when two suitable views are available.
  return (
    (direction < 0 ? 1 : 0.5) + Math.min(0.4, Math.abs(rise) / cabinetWidth)
  );
}

const frontScores = new Map<string, Promise<number>>();
function scoreCatalogPhoto(source: string) {
  const existing = frontScores.get(source);
  if (existing) return existing;
  const pending = new Promise<number>((resolve) => {
    const image = new Image();
    image.crossOrigin = "use-credentials";
    function finish(score: number) {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve(score);
    }
    const timer = setTimeout(() => {
      frontScores.delete(source);
      finish(0);
      image.removeAttribute("src");
    }, 2600);
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const scale = Math.min(
          1,
          192 / Math.max(image.naturalWidth, image.naturalHeight),
        );
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return finish(0);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const { data } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        finish(angledApplianceScore(data, canvas.width, canvas.height, "front"));
      } catch {
        finish(0);
      }
    };
    image.onerror = () => {
      frontScores.delete(source);
      finish(0);
    };
    image.src = resolveAsset(source);
  });
  if (frontScores.size >= 500)
    frontScores.delete(frontScores.keys().next().value!);
  frontScores.set(source, pending);
  return pending;
}

type PhotoChoice = { original: string; front: string };

export function hasCatalogDefaultPhoto(product: Product) {
  return Boolean(
    product.image &&
    !product.catalogMissing &&
    product.showImage !== false &&
    !product.brochureImageManual &&
    !product.aiOriginalImage &&
    !product.skipAiCutout &&
    product.aiReviewedImageSource !== product.image &&
    !Object.values(product.excelSource?.cells || {}).includes(product.image),
  );
}

/** Only inspect stored gallery photos for the catalog default. No image is generated here. */
export async function chooseApplianceGalleryPhotos(products: Product[]) {
  const choices = new Map<string, PhotoChoice>();
  const candidates = products.filter(
    (product) =>
      hasCatalogDefaultPhoto(product) && isCatalogAppliance(product),
  );
  const codes = [...new Set(candidates.map(({ code }) => importCode(code)))];
  if (!codes.length) return choices;
  const catalog = new Map(
    (await catalogByCodes(codes, AbortSignal.timeout(6000)).catch(() => [])).map((product) => [
      importCode(product.code),
      product,
    ]),
  );
  const inFlight = new Map<string, Promise<string>>();
  // Bound gallery reads when many appliances are added in a single workbook.
  for (let start = 0; start < candidates.length; start += 4) {
    await Promise.all(
      candidates.slice(start, start + 4).map(async (product) => {
        const key = importCode(product.code);
        const item = catalog.get(key);
        const original = product.image!;
        if (
          !item?.images?.length ||
          ![item.image, item.localImage, item.imageUrl].includes(original) ||
          !isCatalogAppliance(item)
        )
          return;
        let job = inFlight.get(key);
        if (!job) {
          job = preferredGalleryPhoto(original, item.images);
          inFlight.set(key, job);
        }
        const front = await job;
        if (front && front !== original)
          choices.set(product.code, { original, front });
      }),
    );
  }
  return choices;
}

async function preferredGalleryPhoto(original: string, gallery: string[]) {
  const alternatives = [...new Set(gallery)].filter(
    (source) => source && source !== original,
  );
  if (!alternatives.length || (await scoreCatalogPhoto(original)))
    return original;
  for (let start = 0; start < alternatives.length; start += 3) {
    const scores = await Promise.all(
      alternatives
        .slice(start, start + 3)
        .map(async (source) => ({
          source,
          score: await scoreCatalogPhoto(source),
        })),
    );
    const best = scores.sort((a, b) => b.score - a.score)[0];
    if (best?.score) return best.source;
  }
  return original;
}
