import { refineCutoutEdges } from "./cutoutEdges";
import { visibleImageBoundsFromPixels } from "./screenGeometry";

type Pixels = Uint8ClampedArray;

// Earlier imports predate the per-row refinement flag. Comb teeth in studio
// photos need the same edge treatment as newly imported grooming kits.
export function isGroomingPhoto(name: string) {
  return /\b(?:qethj\w*|rruaj\w*|trimm?er\w*|multigroom\w*|grooming|clippers?|shavers?)\b/i.test(name);
}

function plainBackdrop(pixels: Pixels, width: number, height: number, cabinet = false) {
  const corners = [0, width - 1, width * (height - 1), width * height - 1];
  if (width < 3 || height < 3) return null;
  const neutralLight = (index: number) => {
    const offset = index * 4;
    const red = pixels[offset]!;
    const green = pixels[offset + 1]!;
    const blue = pixels[offset + 2]!;
    const low = Math.min(red, green, blue);
    return pixels[offset + 3]! >= 245 && low >= 160 &&
      Math.max(red, green, blue) - low <= 22;
  };
  if (!corners.every(neutralLight)) return null;
  const shade = (index: number) =>
    (pixels[index * 4]! + pixels[index * 4 + 1]! + pixels[index * 4 + 2]!) / 3;
  const [topLeft, topRight, bottomLeft, bottomRight] = corners.map(shade) as [number, number, number, number];
  const matches = (index: number) => {
    if (!neutralLight(index)) return false;
    const x = (index % width) / (width - 1);
    const y = Math.floor(index / width) / (height - 1);
    const topShade = topLeft + (topRight - topLeft) * x;
    const bottomShade = bottomLeft + (bottomRight - bottomLeft) * x;
    const matte = topShade + (bottomShade - topShade) * y;
    return cabinet ? Math.abs(shade(index) - matte) <= 6 : shade(index) >= matte - 25;
  };
  let top = 0;
  let bottom = 0;
  let left = 0;
  let right = 0;
  for (let x = 0; x < width; x++) {
    top += Number(matches(x));
    bottom += Number(matches((height - 1) * width + x));
  }
  for (let y = 0; y < height; y++) {
    left += Number(matches(y * width));
    right += Number(matches(y * width + width - 1));
  }
  return top >= width * 0.73 &&
    bottom >= width * 0.73 &&
    left >= height * 0.73 &&
    right >= height * 0.73
    ? matches
    : null;
}

/** Remove a light studio matte connected to the outside of the frame.
 * Enclosed highlights, screens and light product surfaces retain their pixels. */
export function clearPlainProductBackdrop(
  pixels: Pixels,
  width: number,
  height: number,
  cabinet = false,
) {
  const matches = plainBackdrop(pixels, width, height, cabinet);
  if (!matches) return false;
  const count = width * height;
  const exterior = new Uint8Array(count);
  const queue = new Uint32Array(count);
  let tail = 0;
  // Solid appliance fronts and the spaces between racks belong to the
  // cabinet. Remove only margins outside the first and last edge on each row.
  const protectedBody = new Uint8Array(count);
  if (cabinet) {
    for (let y = 0; y < height; y++) {
      const start = y * width;
      let left = start, right = start + width - 1;
      while (left <= right && matches(left)) left++;
      while (right > left && matches(right)) right--;
      if (right > left) protectedBody.fill(1, left, right + 1);
    }
  }
  const add = (index: number) => {
    if (protectedBody[index]) return;
    if (exterior[index] || !matches(index)) return;
    exterior[index] = 1;
    queue[tail++] = index;
  };
  for (let x = 0; x < width; x++) {
    add(x);
    add((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    add(y * width);
    add(y * width + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const index = queue[head]!;
    const x = index % width;
    if (x > 0) add(index - 1);
    if (x + 1 < width) add(index + 1);
    if (index >= width) add(index - width);
    if (index + width < count) add(index + width);
  }
  if (tail < count * (cabinet ? 0.003 : 0.08) || tail > count * 0.975) return false;
  for (let index = 0; index < tail; index++) pixels[queue[index]! * 4 + 3] = 0;
  return true;
}

const photoCache = new Map<string, string | null>();

/** A saved photo is unchanged. The editor and export use the same local cutout. */
export function productPhotoWithoutPlainBackdrop(image: HTMLImageElement, cabinet = false, refine = false) {
  if (!image.naturalWidth || !image.naturalHeight) return null;
  const source = (refine ? "refined:" : "") + (cabinet ? "cabinet:" : "") + (image.currentSrc || image.src);
  if (photoCache.has(source)) return photoCache.get(source) ?? null;
  let result: string | null = null;
  try {
    const canvas = image.ownerDocument.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    const draw = (limit: number, sampleInset = 0) => {
      const scale = Math.min(
        1,
        limit / Math.max(image.naturalWidth, image.naturalHeight),
      );
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const frame = context.getImageData(0, 0, canvas.width, canvas.height);
      const bounds = visibleImageBoundsFromPixels(
        frame.data,
        frame.width,
        frame.height,
      );
      if (!bounds || (refine && !cabinet && !sampleInset)) return { frame, x: 0, y: 0 };
      const x = Math.round(bounds.left * frame.width) + sampleInset;
      const y = Math.round(bounds.top * frame.height) + sampleInset;
      const width = Math.round(bounds.right * frame.width) - x - sampleInset;
      const height = Math.round(bounds.bottom * frame.height) - y - sampleInset;
      return {
        frame:
          width > 2 && height > 2
            ? context.getImageData(x, y, width, height)
            : frame,
        x: width > 2 && height > 2 ? x : 0,
        y: width > 2 && height > 2 ? y : 0,
      };
    };
    const { frame: preview } = draw(160, 1);
    const transparent = refine && !cabinet && preview.data.some((v, i) => i % 4 === 3 && v < 12);
    if (transparent || cabinet || plainBackdrop(preview.data, preview.width, preview.height)) {
      const { frame, x, y } = draw(refine ? 4096 : 2048);
      const matte = (frame.data[0]! + frame.data[1]! + frame.data[2]!) / 3;
      const cleared = !transparent && clearPlainProductBackdrop(frame.data, frame.width, frame.height, cabinet);
      const refined = refine && !cabinet && refineCutoutEdges(
        frame.data, frame.width, frame.height, cleared ? matte : 255,
      );
      if (cleared || refined) {
        context.putImageData(frame, x, y);
        result = canvas.toDataURL("image/png");
      }
    }
  } catch {
    // A remote image without pixel access still uses the normal photo workflow.
  }
  if (source.length <= 2_000_000) {
    photoCache.set(source, result);
    if (photoCache.size > 24)
      photoCache.delete(photoCache.keys().next().value!);
  }
  return result;
}
