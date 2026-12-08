import { ApiError, uploadImage } from "../../api/client";
import type { Campaign } from "../../domain/models";

const imageData = /^data:(image\/(?:png|jpeg|webp|gif|svg\+xml|avif));base64,/i;
// Some corporate networks report offline even while authenticated requests succeed.
let connectedUntil = 0;
export function confirmBrochureConnection() {
  connectedUntil = Date.now() + 15_000;
}
if (typeof window !== "undefined")
  window.addEventListener("offline", () => { connectedUntil = 0; });
export function brochureIsOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false && Date.now() >= connectedUntil;
}

export async function readBrochureImage(file?: File | null): Promise<string> {
  if (!file) return "";
  if (
    !imageData.test(`data:${file.type};base64,`) ||
    file.size > 12 * 1024 * 1024
  )
    throw new Error("Choose a supported image under 12 MB.");
  if (!brochureIsOffline()) {
    try {
      return await uploadImage(file);
    } catch (error) {
      if (
        !brochureIsOffline() &&
        !(error instanceof TypeError) &&
        !(
          error instanceof ApiError &&
          (error.status === 408 || error.status >= 500)
        )
      )
        throw error;
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function mapDraftImages(
  value: unknown,
  map: (source: string) => string,
): unknown {
  if (typeof value === "string")
    return imageData.test(value) ? map(value) : value;
  if (Array.isArray(value))
    return value.map((item) => mapDraftImages(item, map));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        mapDraftImages(item, map),
      ]),
    );
  return value;
}

export function resolvedDraftImages(
  campaign: Campaign,
  uploaded: ReadonlyMap<string, string>,
) {
  if (!uploaded.size) return campaign;
  return mapDraftImages(
    campaign,
    (source) => uploaded.get(source) ?? source,
  ) as Campaign;
}

/** Upload each file separately so its original bytes stay outside the JSON save limit. */
export async function uploadDraftImages(
  campaign: Campaign,
  uploaded: Map<string, string>,
  signal: AbortSignal,
) {
  const images = new Set<string>();
  mapDraftImages(campaign, (source) => {
    if (!uploaded.has(source)) images.add(source);
    return source;
  });
  for (const source of images) {
    const match = imageData.exec(source)!;
    const mime = match[1]!;
    const decoded = atob(source.slice(match[0].length));
    const bytes = Uint8Array.from(decoded, (character) =>
      character.charCodeAt(0),
    );
    const image = await uploadImage(
      new File([bytes], "brochure-upload", { type: mime }),
      signal,
    );
    uploaded.set(source, image);
  }
  return resolvedDraftImages(campaign, uploaded);
}
