import { visibleImageBoundsFromPixels } from "./screenGeometry";

type Pixels = Uint8ClampedArray;

function plainBackdrop(pixels: Pixels, width: number, height: number) {
  const rgb = (index: number) => pixels.subarray(index * 4, index * 4 + 3);
  const corners = [0, width - 1, width * (height - 1), width * height - 1];
  const matte = rgb(0);
  const [red, green, blue] = matte;
  const matches = (index: number) =>
    pixels[index * 4 + 3]! >= 250 &&
    Math.abs(red! - pixels[index * 4]!) <= 12 &&
    Math.abs(green! - pixels[index * 4 + 1]!) <= 12 &&
    Math.abs(blue! - pixels[index * 4 + 2]!) <= 12;
  if (
    Math.min(...matte) < 175 ||
    Math.max(...matte) - Math.min(...matte) > 15 ||
    !corners.every(matches)
  )
    return null;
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
  return top >= width * 0.9 &&
    bottom >= width * 0.9 &&
    left >= height * 0.9 &&
    right >= height * 0.9
    ? matches
    : null;
}

/** Remove only a flat studio matte connected to the outside of the frame.
 * Enclosed highlights, screens and light product surfaces retain their pixels. */
export function clearPlainProductBackdrop(
  pixels: Pixels,
  width: number,
  height: number,
) {
  const matches = plainBackdrop(pixels, width, height);
  if (!matches) return false;
  const count = width * height;
  const exterior = new Uint8Array(count);
  const queue = new Uint32Array(count);
  let tail = 0;
  const add = (index: number) => {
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
  if (tail < count * 0.08 || tail > count * 0.92) return false;
  for (let index = 0; index < tail; index++) pixels[queue[index]! * 4 + 3] = 0;
  return true;
}

const photoCache = new Map<string, string | null>();

/** A saved photo is unchanged. The editor and export use the same local cutout. */
export function productPhotoWithoutPlainBackdrop(image: HTMLImageElement) {
  if (!image.naturalWidth || !image.naturalHeight) return null;
  const source = image.currentSrc || image.src;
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
      if (!bounds) return { frame, x: 0, y: 0 };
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
    if (plainBackdrop(preview.data, preview.width, preview.height)) {
      const { frame, x, y } = draw(2048);
      if (clearPlainProductBackdrop(frame.data, frame.width, frame.height)) {
        context.putImageData(frame, x, y);
        result = canvas.toDataURL("image/png");
      }
    }
  } catch {
    // A remote image without pixel access still uses the normal photo workflow.
  }
  if (source.length <= 1500) {
    photoCache.set(source, result);
    if (photoCache.size > 24)
      photoCache.delete(photoCache.keys().next().value!);
  }
  return result;
}
