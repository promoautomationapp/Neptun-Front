// Recover coverage at the exterior of a light studio matte. A hard threshold
// leaves grey/white pixels around dark objects, especially between comb teeth.
// Sample inward along the edge normal, without eroding the whole silhouette.
export function refineCutoutEdges(
  pixels: Uint8ClampedArray, width: number, height: number, matte = 255,
) {
  if (width < 5 || height < 5) return false;
  const size = width * height;
  const alpha = new Uint8Array(size);
  let clear = 0;
  for (let i = 0; i < size; i++) {
    alpha[i] = pixels[i * 4 + 3]!;
    if (alpha[i]! < 12) clear++;
  }
  if (clear < size * 0.01 || clear > size * 0.98) return false;
  const directions = [1, -1, width, -width];
  let changed = false;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (!alpha[i]) continue;
      const offset = i * 4;
      const r = pixels[offset]!, g = pixels[offset + 1]!, b = pixels[offset + 2]!;
      const light = Math.min(r, g, b);
      if (light < 82 || Math.max(r, g, b) - light > 38) continue;
      for (const step of directions) {
        if (alpha[i - step]! >= 12 || alpha[i + step]! < 200) continue;
        const inside = (i + step) * 4;
        const red = pixels[inside]!, green = pixels[inside + 1]!, blue = pixels[inside + 2]!;
        const deepest = Math.min(red, green, blue);
        if (deepest > 150 || light - deepest < 35) continue;
        // Require the observed color to lie on the line from object to matte.
        // This skips colored highlights, pale products and opaque interiors.
        const coverage = Math.max(0, Math.min(1, (matte - light) / (matte - deepest)));
        if (Math.max(
          Math.abs(r - (matte + (red - matte) * coverage)),
          Math.abs(g - (matte + (green - matte) * coverage)),
          Math.abs(b - (matte + (blue - matte) * coverage)),
        ) > 18) continue;
        pixels[offset] = red;
        pixels[offset + 1] = green;
        pixels[offset + 2] = blue;
        pixels[offset + 3] = Math.round(alpha[i]! * coverage);
        changed = true;
        break;
      }
    }
  }
  // Remove isolated flecks only. Stop the search as soon as a component
  // grows beyond the noise threshold, retaining disconnected accessories.
  const limit = Math.min(64, Math.max(2, Math.floor(size / 80000)));
  const seen = new Uint8Array(size);
  const pending = new Uint32Array(limit + 8);
  for (let i = 0; i < size; i++) {
    if (alpha[i]! < 12 || seen[i]) continue;
    const start = i * 4;
    if (pixels[start + 3]! >= 200 && Math.min(pixels[start]!, pixels[start + 1]!, pixels[start + 2]!) < 135) continue;
    if (i > width && alpha[i - 1]! >= 12 && alpha[i - width]! >= 12) continue;
    pending[0] = i;
    seen[i] = 1;
    let n = 1;
    let connected = false;
    for (let head = 0; head < n && n <= limit && !connected; head++) {
      const j = pending[head]!;
      const x = j % width;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (x + dx < 0 || x + dx >= width) continue;
        const k = j + dy * width + dx;
        if (k < 0 || k >= size || alpha[k]! < 12) continue;
        if (seen[k] === 2) connected = true;
        if (seen[k]) continue;
        pending[n++] = k;
        seen[k] = 1;
      }
    }
    for (let j = 0; j < n; j++) {
      const k = pending[j]!;
      seen[k] = 2;
      if (!connected && n <= limit) {
        pixels[k * 4 + 3] = 0;
        changed = true;
      }
    }
  }
  return changed;
}
