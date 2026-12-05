import encode, { init } from "@jsquash/jpeg/encode.js";
import wasmUrl from "@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm?url";

let initialized = false;
self.onmessage = async ({
  data,
}: MessageEvent<{ pixels: ImageData; budget: number }>) => {
  try {
    if (!initialized) {
      await init({ locateFile: () => wasmUrl });
      initialized = true;
    }
    const { pixels, budget } = data;
    // Preserve fine type and high-contrast edges. Measure actual compressed
    // bytes before reducing dimensions, always resampling the original page.
    const compress = (quality: number) =>
      encode(pixels, { quality, progressive: true, optimize_coding: true });
    let low = 79,
      high = 97;
    let best = await compress(low);
    if (best.byteLength <= budget) {
      for (
        let pass = 0;
        pass < 5 && low < high && best.byteLength < budget * 0.965;
        pass++
      ) {
        const quality = Math.ceil((low + high) / 2);
        const candidate = await compress(quality);
        if (candidate.byteLength <= budget) {
          best = candidate;
          low = quality;
        } else high = quality - 1;
      }
    }
    self.postMessage(best, { transfer: [best] });
  } catch {
    self.postMessage(null);
  }
};
