import { SearchableSelect } from "../../components/SearchableSelect";
import type { Campaign, Product, Settings } from "../../domain/models";
import { resolveAsset } from "../../api/client";
import { jsPDF } from "jspdf";
import JSZip from "jszip";
import { toCanvas, getFontEmbedCSS } from "html-to-image";
import type { toCanvas as HtmlToImageToCanvas } from "html-to-image";
import React, { useMemo, useRef, useState } from "react";
import { CoverPage, ProductPage, splitPages, StoresPage } from "./Brochure";
import { Button, Modal } from "./Modals";
import { t } from "./i18n";
import { BackCoverPage } from "./BackCoverPage";
import {
  brochurePageCount,
  includesBackCover,
  includesStoresPage,
} from "./storesSelection";
import {
  brochureExportGeometry,
  resolveBrochureFormat,
} from "./brochureFormat";
import { coverProducts } from "./campaignPages";
import { productPdfLinkCoverage, productPdfLinks } from "./pdfProductLinks";
import { brochureExportSnapshot, logBrochureExport } from "./brochureExportActivity";
import { brochureIsOffline } from "./brochureDraftImages";
import { campaignEditSignature } from "./campaignEditHistory";

function neptunExportImage(source: string) {
  if (brochureIsOffline()) return;
  try {
    const url = new URL(source);
    if (url.protocol === "https:" && ["neptun-ks.com", "www.neptun-ks.com"].includes(url.hostname))
      return resolveAsset(`/api/export-image?url=${encodeURIComponent(source)}`);
  } catch { /* Local or inline image. */ }
}

function fileBase(name?: string) {
  return (
    String(name || "brochure")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "brochure"
  );
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function canvasBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error(t("Could not create the image file."))),
      type,
      quality,
    ),
  );
}

const WEBSITE_PDF_LIMIT = 4_990_000;

async function websitePageJpeg(canvas: HTMLCanvasElement, budget: number) {
  const resized = canvas.ownerDocument.createElement("canvas");
  try {
    let source = canvas;
    for (;;) {
      const highQuality = await canvasBlob(source, "image/jpeg", 0.98);
      if (highQuality.size <= budget) return highQuality;
      let low = 0.76;
      let high = 0.98;
      let best = await canvasBlob(source, "image/jpeg", low);
      if (best.size <= budget) {
        for (let pass = 0; pass < 6; pass++) {
          const quality = (low + high) / 2;
          const candidate = await canvasBlob(source, "image/jpeg", quality);
          if (candidate.size <= budget) {
            best = candidate;
            low = quality;
          } else high = quality;
        }
        return best;
      }
      if (source.width <= 128) throw new Error(t("Could not fit this brochure under 4.99 MB."));
      const factor = Math.min(0.9, Math.sqrt(budget / best.size));
      resized.width = Math.max(128, Math.floor(source.width * factor));
      resized.height = Math.max(1, Math.round(resized.width * canvas.height / canvas.width));
      const context = resized.getContext("2d");
      if (!context) throw new Error(t("Could not create the image file."));
      context.imageSmoothingQuality = "high";
      context.drawImage(canvas, 0, 0, resized.width, resized.height);
      source = resized;
    }
  } finally {
    resized.width = resized.height = 0;
  }
}

const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

const blankExportImage =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** Only the temporary export stage is changed; keep the missing photo's space. */
function blankUnavailableImage(image: HTMLImageElement) {
  const rect = image.getBoundingClientRect();
  const width = image.offsetWidth || rect.width;
  const height = image.offsetHeight || rect.height;
  if (width > 0) image.style.width = `${width}px`;
  if (height > 0) image.style.height = `${height}px`;
  image.style.boxSizing = "border-box";
  image.style.visibility = "hidden";
  image.removeAttribute("srcset");
  image.src = blankExportImage;
}

function rasterImageSource(image: HTMLImageElement) {
  return image.currentSrc || image.src;
}

function readyPhoto(image: HTMLImageElement) {
  return image.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
}

function loadedImageData(image: HTMLImageElement) {
  if (!image.complete || !image.naturalWidth || !image.naturalHeight) return;
  const source = rasterImageSource(image);
  if (source.startsWith("data:")) return source;
  const canvas = image.ownerDocument.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  try {
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(image, 0, 0);
    return canvas.toDataURL("image/png");
  } catch { /* Pixels from some external hosts are protected by the browser. */ }
  finally { canvas.width = canvas.height = 0; }
}

function photoKeys(image: HTMLImageElement) {
  const source = rasterImageSource(image);
  const owner = image.closest("[data-bundle-artwork-code], [data-product-code], [data-banner-offer-code]");
  const code = owner?.getAttribute("data-bundle-artwork-code") || owner?.getAttribute("data-product-code") || owner?.getAttribute("data-banner-offer-code");
  if (!code) return [source];
  const saved = image.getAttribute("data-brochure-photo-source");
  const original = saved ? new URL(saved, image.baseURI).href : source;
  return [`${code}\n${original}`, source];
}

function decodedPreviewImages(root: HTMLElement) {
  const images = new Map<string, HTMLImageElement>();
  const selector = ".cs-brochure-preview-dialog .cs-preview-dialog-stage img, .cs-page-preview .cs-preview-paper img";
  for (const image of root.ownerDocument.querySelectorAll<HTMLImageElement>(selector)) {
    if (root.contains(image) || !readyPhoto(image) || !image.getClientRects().length) continue;
    const style = image.ownerDocument.defaultView?.getComputedStyle(image);
    if (style?.visibility === "hidden" || style?.opacity === "0") continue;
    for (const key of photoKeys(image)) if (!images.has(key)) images.set(key, image);
  }
  return images;
}

async function waitForImage(image: HTMLImageElement, deadline: number) {
  while (Date.now() < deadline) {
    // Product photos can swap to a cutout after the first load.
    const source = image.src;
    if (!image.complete) {
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          image.removeEventListener("load", finish);
          image.removeEventListener("error", finish);
          resolve();
        };
        const timer = setTimeout(finish, Math.max(0, deadline - Date.now()));
        image.addEventListener("load", finish, { once: true });
        image.addEventListener("error", finish, { once: true });
        if (image.complete) finish();
      });
    }
    if (image.complete && image.naturalWidth && image.decode)
      await image.decode().catch(() => {});
    await nextFrame();
    if (image.src !== source) continue;
    return image.complete && image.naturalWidth > 0;
  }
  return false;
}

function useExportImage(image: HTMLImageElement, source: string) {
  image.removeAttribute("srcset");
  image.src = source;
}

export async function readyImages(root: HTMLElement) {
  await root.ownerDocument.fonts.ready;
  const preview = decodedPreviewImages(root);
  const unavailable: HTMLImageElement[] = [];
  await Promise.all([...root.querySelectorAll("img")].map(async (image) => {
    image.loading = "eager";
    const original = image.src;
    const source = rasterImageSource(image);
    const candidates = photoKeys(image).map((key) => preview.get(key));
    // If the editor has already prepared a transparent version of this exact
    // source, use it before reloading the original for the offscreen stage.
    const prepared = candidates.find((candidate) =>
      candidate && rasterImageSource(candidate).startsWith("data:") &&
      rasterImageSource(candidate) !== source,
    );
    if (prepared) useExportImage(image, rasterImageSource(prepared));
    if (await waitForImage(image, Date.now() + 10_000)) return;
    const current = candidates.find(Boolean);
    const embedded = current && loadedImageData(current);
    if (embedded && embedded !== image.src) {
      useExportImage(image, embedded);
      if (await waitForImage(image, Date.now() + 3_000)) return;
    }
    const proxy = neptunExportImage(original);
    if (proxy && proxy !== image.src) {
      useExportImage(image, proxy);
      if (await waitForImage(image, Date.now() + 10_000)) return;
    }
    unavailable.push(image);
    blankUnavailableImage(image);
  }));
  await nextFrame();
  return unavailable;
}

export function missingExportPhotos(
  products: readonly Product[],
  page: string,
  respectHiddenLayers = false,
): string[] {
  return products.flatMap((offer) =>
    (offer.bundleProducts?.length ? offer.bundleProducts : [offer])
      .filter(
        (product) =>
          product.showImage !== false &&
          (!respectHiddenLayers || !offer.bundleProducts?.length || !Array.isArray(offer.productArtworks) ||
            offer.productArtworks.some((layer) => layer.type === "bundle-product" && layer.memberCode === product.code && !layer.hidden)) &&
          !(product.image || product.localImage || product.imageUrl),
      )
      .map((product) => `${page} · ${product.name} (${product.code})`),
  );
}

/** html-to-image skips SVG descendants when detecting used font families. */
export async function brochureExportFontCSS(
  root: HTMLElement,
  embed: typeof getFontEmbedCSS = getFontEmbedCSS,
) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  if (!view) throw new Error(t("Could not prepare brochure pages."));
  const probes = document.createElement("div");
  probes.hidden = true;
  probes.setAttribute("data-export-hide", "true");
  const families = new Set<string>();
  for (const node of [root, ...root.querySelectorAll("*")]) {
    const family = view.getComputedStyle(node).fontFamily;
    if (!family || families.has(family)) continue;
    families.add(family);
    const probe = document.createElement("span");
    probe.style.fontFamily = family;
    probes.append(probe);
  }
  root.append(probes);
  try {
    const css = await embed(root, {
      fetchRequestInit: { cache: "force-cache" },
    });
    if (
      /url\(\s*["']?\s*["']?\s*\)/i.test(css) ||
      (!css &&
        [...families].some((family) =>
          /TSTAR|SkolaSans|Cera Pro/i.test(family),
        ))
    )
      throw new Error(
        t("Brochure fonts could not be loaded. Please retry the download."),
      );
    return css;
  } finally {
    probes.remove();
  }
}

export function preserveExportTypography(page: HTMLElement) {
  const document = page.ownerDocument;
  const view = document.defaultView;
  if (!view) throw new Error(t("Could not prepare brochure pages."));
  const attribute = "data-brochure-export-font";
  const nodes = [page, ...page.querySelectorAll("*")];
  const rules: string[] = [];
  const previous: Array<[Element, string | null]> = [];
  const prefix = `font-${Date.now().toString(36)}`;
  nodes.forEach((node, index) => {
    const computed = view.getComputedStyle(node);
    const size = computed.fontSize;
    if (!/^\d+(?:\.\d+)?px$/.test(size)) return;
    previous.push([node, node.getAttribute(attribute)]);
    const id = `${prefix}-${index}`;
    node.setAttribute(attribute, id);
    const typography = document.createElement("span").style;
    for (const property of [
      "font-size",
      "font-family",
      "font-weight",
      "font-style",
      "font-stretch",
      "letter-spacing",
      "line-height",
    ]) {
      const value = computed.getPropertyValue(property);
      if (value) typography.setProperty(property, value, "important");
    }
    if (node.matches([
      ".brochure-apple-page-branding",
      ".brochure-apple-page-branding .campaign-asset-artwork",
      ".brochure-apple-page-branding img",
      ".brochure-apple-offer-branding",
      ".brochure-apple-offer-branding .campaign-asset-artwork",
      ".brochure-apple-offer-branding img",
      ".brochure-inch-label",
    ].join(","))) {
      // Keep the measured artwork boxes when the rasterizer clones the page into an SVG.
      for (const property of ["width", "height", "top", "left", "transform", "transform-origin"]) {
        const value = computed.getPropertyValue(property);
        if (value && value !== "auto") typography.setProperty(property, value, "important");
      }
    }
    rules.push(`[${attribute}="${id}"]{${typography.cssText}}`);
  });
  const style = document.createElement("style");
  // html-to-image rounds computed font sizes down when cloning in some
  // browsers. Pin HTML and SVG typography to the same computed preview values.
  style.textContent = rules.join("\n");
  page.appendChild(style);
  return () => {
    style.remove();
    previous.forEach(([node, value]) =>
      value === null
        ? node.removeAttribute(attribute)
        : node.setAttribute(attribute, value),
    );
  };
}

function readImageBlob(blob: Blob) {
  return new Promise<string | undefined>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(blob);
  });
}

async function embedLoadedPageImages(page: HTMLElement, signal: AbortSignal) {
  const preview = decodedPreviewImages(page);
  const original = new Map<HTMLImageElement, { src: string | null; srcset: string | null }>();
  const cache = new Map<string, Promise<string | undefined>>();
  const originalStyles = new Map<HTMLElement, Map<string, [string, string]>>();
  const apiOrigin = new URL(resolveAsset("/api/"), page.baseURI).origin;
  const load = (source: string) => {
    let pending = cache.get(source);
    if (!pending) {
      pending = (async () => {
        const controller = new AbortController();
        const abort = () => controller.abort();
        const timeout = setTimeout(abort, 4_000);
        if (signal.aborted) abort();
        else signal.addEventListener("abort", abort, { once: true });
        try {
          const url = new URL(source, page.baseURI);
          const api = url.origin === apiOrigin && url.pathname.startsWith("/api/");
          const response = await fetch(url, {
            cache: "force-cache", signal: controller.signal, credentials: api ? "include" : "same-origin",
          });
          if (response.ok && response.headers.get("Content-Type")?.startsWith("image/"))
            return await readImageBlob(await response.blob());
        } catch { /* Use the decoded image or catalog proxy on failure. */ }
        finally {
          clearTimeout(timeout);
          signal.removeEventListener("abort", abort);
        }
      })();
      cache.set(source, pending);
    }
    return pending;
  };
  const embeds = [...page.querySelectorAll("img")].map(async (image) => {
    const source = rasterImageSource(image);
    if (!readyPhoto(image) || source.startsWith("data:")) return;
    let embedded = await load(source);
    const reusable = preview.get(source);
    if (!embedded) embedded = loadedImageData(image) || (reusable && loadedImageData(reusable));
    const proxy = !embedded && neptunExportImage(source);
    if (proxy) embedded = await load(proxy);
    if (!embedded || rasterImageSource(image) !== source) return;
    original.set(image, { src: image.getAttribute("src"), srcset: image.getAttribute("srcset") });
    useExportImage(image, embedded);
  });
  const view = page.ownerDocument.defaultView;
  if (view) for (const node of [page, ...page.querySelectorAll<HTMLElement>("*")]) {
    const style = view.getComputedStyle(node);
    for (const property of ["background-image", "mask-image"]) {
      const value = style.getPropertyValue(property);
      const references = [...value.matchAll(/url\((?:"([^"]+)"|'([^']+)'|([^)]+))\)/g)];
      if (!references.length) continue;
      embeds.push((async () => {
        let embedded = value;
        for (const [segment, double, single, plain] of references) {
          const source = (double ?? single ?? plain ?? "").trim();
          if (!source || /^(?:data:|#)/.test(source)) continue;
          const absolute = new URL(source, page.baseURI).href;
          const reusable = preview.get(absolute);
          let data = await load(absolute) || (reusable && loadedImageData(reusable));
          const proxy = !data && neptunExportImage(absolute);
          if (proxy) data = await load(proxy);
          if (data) embedded = embedded.replace(segment, `url("${data}")`);
        }
        if (embedded === value) return;
        const properties = originalStyles.get(node) ?? new Map();
        properties.set(property, [node.style.getPropertyValue(property), node.style.getPropertyPriority(property)]);
        originalStyles.set(node, properties);
        node.style.setProperty(property, embedded, "important");
      })());
    }
  }
  await Promise.all(embeds);
  return () => {
    original.forEach(({ src, srcset }, image) => {
      if (srcset === null) image.removeAttribute("srcset");
      else image.setAttribute("srcset", srcset);
      if (src === null) image.removeAttribute("src");
      else image.setAttribute("src", src);
    });
    originalStyles.forEach((properties, node) => properties.forEach(([value, priority], property) => {
      if (value) node.style.setProperty(property, value, priority);
      else node.style.removeProperty(property);
    }));
  };
}

export async function captureBrochurePage(
  page: HTMLElement,
  geometry: ReturnType<typeof brochureExportGeometry>,
  {
    toCanvas,
    fontEmbedCSS,
    onUnavailableImage,
  }: {
    toCanvas: typeof HtmlToImageToCanvas;
    fontEmbedCSS?: string;
    onUnavailableImage?: (image?: Element) => void;
  },
) {
  const rect = page.getBoundingClientRect();
  const expectedRatio = geometry.previewWidth / geometry.previewHeight;
  if (
    !(rect.width > 0 && rect.height > 0) ||
    Math.abs(rect.width / rect.height / expectedRatio - 1) > 0.001
  )
    throw new Error(
      t(
        "The brochure preview size does not match the selected format. Please retry.",
      ),
    );
  const restoreTypography = preserveExportTypography(page);
  const resources = new AbortController();
  const timeout = setTimeout(() => resources.abort(), 30_000);
  let restoreImages: (() => void) | undefined;
  try {
    // Preserve assets that were already visible before the rasterizer clones the page.
    restoreImages = await embedLoadedPageImages(page, resources.signal);
    const canvas = await toCanvas(page, {
      width: rect.width,
      height: rect.height,
      canvasWidth: geometry.canvasWidth,
      canvasHeight: geometry.canvasHeight,
      pixelRatio: geometry.pixelRatio,
      skipAutoScale: true,
      includeQueryParams: true,
      fetchRequestInit: { signal: resources.signal, cache: "force-cache" },
      // Covers CSS/SVG resources and a photo that fails during embedding after
      // it had loaded in the export stage. The layout stays intact.
      get imagePlaceholder() {
        // html-to-image reads this only when fetching a resource fails,
        // including CSS backgrounds for which there is no image error event.
        onUnavailableImage?.();
        return blankExportImage;
      },
      onImageErrorHandler: (event) => {
        if (event instanceof Event && event.target instanceof Element) {
          (event.target as HTMLElement | SVGElement).style.visibility =
            "hidden";
          onUnavailableImage?.(event.target);
        }
      },
      filter: (node) =>
        !(node instanceof Element) ||
        node.getAttribute("data-export-hide") !== "true",
      ...(fontEmbedCSS ? { fontEmbedCSS } : {}),
    });
    if (canvas.width !== geometry.width || canvas.height !== geometry.height)
      throw new Error(t("The exported page size is incorrect. Please retry."));
    return canvas;
  } finally {
    clearTimeout(timeout);
    resources.abort();
    restoreImages?.();
    restoreTypography();
  }
}

export function brochureExportPageNode(stage: HTMLElement, index: number) {
  return (
    stage.querySelector<HTMLElement>(
      `[data-export-page="${index}"] .brochure-output-page`,
    ) ||
    stage.querySelector<HTMLElement>(
      `[data-export-page="${index}"] .brochure-page`,
    )
  );
}

function exportLayout(campaign: Campaign) {
  const pages = splitPages(campaign);
  const hasStoresPage = includesStoresPage(campaign);
  const hasBackCover = includesBackCover(campaign);
  const pageCount = brochurePageCount(campaign, pages.length);
  const pageFormat = resolveBrochureFormat(campaign);
  const geometry = brochureExportGeometry(pageFormat, undefined, "high-quality");
  const labels = [
    t("Cover"),
    ...pages.map((_, index) => `${t("Page")} ${index + 2}`),
    ...(hasStoresPage ? [t("Stores & details")] : []),
    ...(hasBackCover ? [t("Back cover")] : []),
  ];
  return { pages, hasStoresPage, hasBackCover, pageCount, pageFormat, geometry, labels };
}

export function BrochureExport({
  campaign,
  getCurrentCampaign,
  settings,
  initialPage = 0,
  onClose,
  onPrintPdf,
}: {
  campaign: Campaign;
  getCurrentCampaign?: () => Campaign | undefined;
  settings: Settings;
  initialPage?: number;
  onClose: () => void;
  onPrintPdf?: (pageIndex: number | undefined) => void;
}) {
  const { pages, pageCount, pageFormat, geometry, labels } = useMemo(
    () => exportLayout(campaign), [campaign],
  );
  const [format, setFormat] = useState("pdf");
  const [compactPdf, setCompactPdf] = useState(false);
  const [websitePdf, setWebsitePdf] = useState(false);
  const [scope, setScope] = useState("all");
  const [pageIndex, setPageIndex] = useState(
    Math.max(0, Math.min(pageCount - 1, initialPage)),
  );
  const [renderIndexes, setRenderIndexes] = useState<number[]>([]);
  const [renderJob, setRenderJob] = useState<{ campaign: Campaign; settings: Settings } | null>(null);
  const paper = useMemo(() => renderJob && exportLayout(renderJob.campaign), [renderJob]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [pendingFile, setPendingFile] = useState<{
    blob: Blob;
    filename: string;
    snapshot: ReturnType<typeof brochureExportSnapshot>;
    design: string;
    settings: Settings;
  } | null>(null);
  const [unavailablePhotos, setUnavailablePhotos] = useState<string[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const currentPage = Math.max(0, Math.min(pageCount - 1, pageIndex));
  const selectedIndexes =
    scope === "all"
      ? Array.from({ length: pageCount }, (_, index) => index)
      : [currentPage];
  const linkCoverage = productPdfLinkCoverage(
    selectedIndexes.flatMap((index) =>
      index === 0 ? coverProducts(campaign) : pages[index - 1]?.products || [],
    ),
  );
  const knownMissing = selectedIndexes.flatMap((index) =>
    missingExportPhotos(
      index === 0 ? coverProducts(campaign) : pages[index - 1]?.products || [],
      labels[index] || `${t("Page")} ${index + 1}`,
      campaign.brochureWorkflowVersion === 1,
    ),
  );
  const currentDesign = useMemo(() => campaignEditSignature(campaign), [campaign]);
  const prepared = pendingFile?.design === currentDesign && pendingFile.settings === settings;
  const warnings = prepared ? unavailablePhotos : knownMissing;
  function resetPreparedDownload() {
    setPendingFile(null);
    setUnavailablePhotos([]);
  }

  async function download() {
    if (busy) return;
    const latest = getCurrentCampaign ? getCurrentCampaign() : campaign;
    if (!latest) {
      setError(t("This brochure has been deleted."));
      return;
    }
    const design = campaignEditSignature(latest);
    if (pendingFile?.design === design && pendingFile.settings === settings) {
      saveBlob(pendingFile.blob, pendingFile.filename);
      logBrochureExport(pendingFile.snapshot);
      onClose();
      return;
    }
    const { pageCount, pages, geometry: fullGeometry, labels } = exportLayout(latest);
    const selectedPage = Math.max(0, Math.min(pageCount - 1, pageIndex));
    const indexes = scope === "all" ? Array.from({ length: pageCount }, (_, index) => index) : [selectedPage];
    const website = format === "pdf" && websitePdf;
    const geometry = website && indexes.length > 1
      ? brochureExportGeometry(latest, fullGeometry.previewWidth, "print")
      : fullGeometry;
    let websiteBudget = WEBSITE_PDF_LIMIT - Math.max(50_000, indexes.length * 4_000);
    const snapshot = brochureExportSnapshot(
      latest,
      format === "jpg" ? "jpeg" : format === "png" ? "png" : "pdf",
      scope === "one" ? selectedPage + 1 : undefined,
      format === "pdf" ? compactPdf || website ? "compact" : "lossless" : undefined,
    );
    setBusy(true);
    setError("");
    resetPreparedDownload();
    setRenderJob({ campaign: latest, settings });
    try {
      const knownMissing = indexes.flatMap((index) => missingExportPhotos(
        index === 0 ? coverProducts(latest) : pages[index - 1]?.products || [],
        labels[index] || `${t("Page")} ${index + 1}`,
        latest.brochureWorkflowVersion === 1,
      ));
      const unavailable = new Set(knownMissing);
      let file: { blob: Blob; filename: string } | undefined;
      const base = fileBase(latest.name);
      let pdf: jsPDF | undefined;
      let zip: JSZip | undefined;
      if (format === "pdf") {
        pdf = new jsPDF({
          orientation: geometry.orientation,
          unit: "mm",
          format: [geometry.pdfWidthMm, geometry.pdfHeightMm],
          compress: true,
        });
      } else if (scope === "all") {
        zip = new JSZip();
      }
      for (let position = 0; position < indexes.length; position += 1) {
        const index = indexes[position];
        if (index === undefined)
          throw new Error(t("Could not prepare brochure pages."));
        // Render one page at a time to avoid holding every
        // product image and page canvas in memory for long brochures.
        setRenderIndexes([index]);
        setProgress(
          `${t("Loading brochure images…")} ${position + 1} / ${indexes.length}`,
        );
        await nextFrame();
        await nextFrame();
        const stage = stageRef.current;
        if (!stage) throw new Error(t("Could not prepare brochure pages."));
        const recordUnavailable = (image?: Element) => {
          const name = image?.getAttribute("alt")?.trim() || t("Page artwork");
          const products =
            index === 0
              ? coverProducts(latest)
              : pages[index - 1]?.products || [];
          const product = products
            .flatMap((offer) =>
              offer.bundleProducts?.length ? offer.bundleProducts : [offer],
            )
            .find((product) => product.name === name);
          unavailable.add(
            `${labels[index]} · ${name}${product ? ` (${product.code})` : ""}`,
          );
        };
        (await readyImages(stage)).forEach(recordUnavailable);
        // A later page may introduce a font used only by SVG inch labels or
        // price artwork. Never reuse an incomplete first-page font subset.
        const fontEmbedCSS = await brochureExportFontCSS(stage);
        const page = brochureExportPageNode(stage, index);
        if (!page) throw new Error(t("Could not prepare brochure pages."));
        setProgress(
          `${t("Rendering page")} ${position + 1} / ${indexes.length}`,
        );
        await nextFrame();
        const canvas = await captureBrochurePage(page, geometry, {
          toCanvas,
          fontEmbedCSS,
          onUnavailableImage: recordUnavailable,
        });
        if (format !== "png") {
          // Paint behind transparent pixels rather than replacing the page's
          // own background through html-to-image's backgroundColor option.
          const context = canvas.getContext("2d");
          if (context) {
            context.save();
            context.globalCompositeOperation = "destination-over";
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.restore();
          }
        }
        if (pdf) {
          if (position)
            pdf.addPage(
              [geometry.pdfWidthMm, geometry.pdfHeightMm],
              geometry.orientation,
            );
          const jpeg = website
            ? await websitePageJpeg(canvas, Math.floor(websiteBudget / (indexes.length - position)))
            : compactPdf ? await canvasBlob(canvas, "image/jpeg", 0.98) : undefined;
          if (website && jpeg) websiteBudget -= jpeg.size;
          const image = jpeg ? new Uint8Array(await jpeg.arrayBuffer()) : canvas;
          pdf.addImage(
            image,
            jpeg ? "JPEG" : "PNG",
            0,
            0,
            geometry.pdfWidthMm,
            geometry.pdfHeightMm,
            undefined,
            "SLOW",
          );
          const products =
            index === 0
              ? coverProducts(latest)
              : pages[index - 1]?.products || [];
          for (const link of productPdfLinks(
            page,
            products,
            geometry.pdfWidthMm,
            geometry.pdfHeightMm,
          ))
            pdf.link(link.x, link.y, link.width, link.height, {
              url: link.url,
            });
        } else {
          const extension = format === "png" ? "png" : "jpg";
          const blob = await canvasBlob(
            canvas,
            format === "png" ? "image/png" : "image/jpeg",
            1,
          );
          const filename = `${base}-page-${String(index + 1).padStart(2, "0")}.${extension}`;
          if (zip) zip.file(filename, blob);
          else file = { blob, filename };
        }
        canvas.width = 0;
        canvas.height = 0;
      }
      if (pdf) {
        const blob = pdf.output("blob");
        if (website && blob.size > WEBSITE_PDF_LIMIT) {
          throw new Error(t("Could not fit this brochure under 4.99 MB."));
        }
        file = {
          blob,
          filename: `${base}${scope === "all" ? "" : `-page-${String(selectedPage + 1).padStart(2, "0")}`}${website ? "-website" : ""}.pdf`,
        };
      }
      if (zip) {
        setProgress(t("Packing pages…"));
        file = {
          blob: await zip.generateAsync({
            type: "blob",
            compression: "DEFLATE",
            compressionOptions: { level: 3 },
          }),
          filename: `${base}-${format}-pages.zip`,
        };
      }
      if (!file) throw new Error(t("Could not create the image file."));
      if ([...unavailable].some((item) => !knownMissing.includes(item))) {
        setUnavailablePhotos([...unavailable]);
        setPendingFile({ ...file, snapshot, design, settings });
        return;
      }
      saveBlob(file.blob, file.filename);
      logBrochureExport(snapshot);
      onClose();
    } catch (cause) {
      logBrochureExport(snapshot, "failed");
      setError(
        cause instanceof Error
          ? cause.message
          : t("Could not export the brochure. Please retry."),
      );
    } finally {
      setProgress("");
      setRenderIndexes([]);
      setRenderJob(null);
      setBusy(false);
    }
  }

  return (
    <>
      <Modal
        title={t("Download brochure")}
        kicker={t("HIGH QUALITY EXPORT")}
        onClose={() => {
          if (!busy) onClose();
        }}
      >
        <div className="cs-export-modal">
          <p>
            {t(pageFormat.label)} · {geometry.width} × {geometry.height} px
            {format === "pdf" ? websitePdf ? " · ≤ 4.99 MB" : ` · ${geometry.dpi} DPI` : ""}.{" "}
            {t("Choose a complete brochure or one page.")}
          </p>
          <div
            className="cs-export-options"
            role="group"
            aria-label={t("File format")}
          >
            {(
              [
                ["pdf", "PDF", t("All pages in one document")],
                ["png", "PNG", t("Lossless image quality")],
                ["jpg", "JPG", t("High quality, smaller files")],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                type="button"
                key={value}
                className={format === value ? "active" : ""}
                aria-pressed={format === value}
                disabled={busy}
                onClick={() => {
                  resetPreparedDownload();
                  setFormat(value);
                }}
              >
                <strong>{label}</strong>
                <small>{hint}</small>
              </button>
            ))}
          </div>
          {format === "pdf" && (
            <label className="cs-export-compact">
              <input
                type="checkbox"
                checked={compactPdf}
                disabled={busy || websitePdf}
                onChange={(event) => {
                  resetPreparedDownload();
                  setCompactPdf(event.target.checked);
                }}
              />
              <span>
                <strong>{t("Compact PDF")}</strong>
                <small>{t("Same resolution with high-quality image compression.")}</small>
              </span>
            </label>
          )}
          {format === "pdf" && (
            <label className="cs-export-compact">
              <input type="checkbox" checked={websitePdf} disabled={busy} onChange={(event) => {
                resetPreparedDownload();
                setWebsitePdf(event.target.checked);
              }} />
              <span>
                <strong>{t("Website PDF")}</strong>
                <small>{t("Automatically optimizes the PDF for the 4.99 MB website limit.")}</small>
              </span>
            </label>
          )}
          <div
            className="cs-export-scope"
            role="group"
            aria-label={t("Pages to download")}
          >
            <button
              type="button"
              className={scope === "all" ? "active" : ""}
              aria-pressed={scope === "all"}
              disabled={busy}
              onClick={() => {
                resetPreparedDownload();
                setScope("all");
              }}
            >
              {t("All pages")} <small>({pageCount})</small>
            </button>
            <button
              type="button"
              className={scope === "one" ? "active" : ""}
              aria-pressed={scope === "one"}
              disabled={busy}
              onClick={() => {
                resetPreparedDownload();
                setScope("one");
              }}
            >
              {t("One page")}
            </button>
          </div>
          {scope === "one" && (
            <label className="cs-export-page-select">
              <span>{t("Choose page")}</span>
              <SearchableSelect
                value={currentPage}
                disabled={busy}
                onChange={(event) => {
                  resetPreparedDownload();
                  setPageIndex(Number(event.target.value));
                }}
              >
                {labels.map((label, index) => (
                  <option key={index} value={index}>
                    {String(index + 1).padStart(2, "0")} · {label}
                  </option>
                ))}
              </SearchableSelect>
            </label>
          )}
          <p className="cs-export-note">
            {scope === "all" && format !== "pdf"
              ? t("All image pages download together as a ZIP file.")
              : scope === "all"
                ? t("One PDF contains every brochure page.")
                : t("The selected page downloads as one file.")}
            {format === "pdf" &&
              ` ${t("Products with a saved Neptun link are clickable in the PDF.")}`}
            {format === "pdf" && linkCoverage.total > 0 && (
              <>
                {" "}
                {t("Linked products")}: {linkCoverage.linked}/
                {linkCoverage.total}.
                {linkCoverage.linked < linkCoverage.total && (
                  <>
                    {" "}
                    {linkCoverage.total - linkCoverage.linked}{" "}
                    {t(
                      "products have no verified Neptun link and will remain unlinked.",
                    )}
                  </>
                )}
              </>
            )}
          </p>
          {format === "pdf" && onPrintPdf && (
            <p className="cs-export-note">{t("Choose Save as PDF in the print dialog for sharp text and lines at any zoom.")}</p>
          )}
          {error && (
            <p className="cs-export-error" role="alert">
              {error}
            </p>
          )}
          {warnings.length > 0 && (
            <div className="cs-export-missing-photos" role="alert">
              <strong>{t("Some photos are missing or unavailable")}</strong>
              <p>
                {t(
                  "The photos listed below are missing or could not be loaded. Their spaces will stay blank; prices and other content will be included. Download anyway or return to the editor to add the photos.",
                )}
              </p>
              <ul>
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
          {busy && (
            <div className="cs-export-progress" role="status">
              <span className="cs-export-spinner" />
              {progress || t("Preparing export…")}
            </div>
          )}
        </div>
        <div className="cs-export-actions">
          <Button disabled={busy} onClick={onClose}>
            {t("Cancel")}
          </Button>
          {format === "pdf" && onPrintPdf && (
            <Button disabled={busy} onClick={() => onPrintPdf(scope === "one" ? currentPage : undefined)}>
              {t("Save vector PDF")}
            </Button>
          )}
          <Button
            tone="primary"
            disabled={busy}
            onClick={() => void download()}
          >
            {busy
              ? t("Preparing export…")
              : `↓ ${t(warnings.length ? "Download anyway" : "Download")} ${format.toUpperCase()}${scope === "all" && format !== "pdf" ? " ZIP" : ""}`}
          </Button>
        </div>
      </Modal>
      {renderJob && paper && renderIndexes.length > 0 && (
        <div
          className="cs-export-stage"
          ref={stageRef}
          aria-hidden="true"
          style={{
            "--export-page-width": `${paper.geometry.previewWidth}px`,
            "--export-page-height": `${paper.geometry.previewHeight}px`,
            "--brochure-page-aspect": paper.pageFormat.aspectRatio,
          }}
        >
          {renderIndexes.map((index) => (
            <div
              className="cs-export-sheet"
              data-export-page={index}
              key={index}
            >
              {index === 0 ? (
                <CoverPage campaign={renderJob.campaign} settings={renderJob.settings} />
              ) : paper.hasBackCover && index === paper.pageCount - 1 ? (
                <BackCoverPage campaign={renderJob.campaign} />
              ) : paper.hasStoresPage && index === paper.pages.length + 1 ? (
                <StoresPage campaign={renderJob.campaign} settings={renderJob.settings} />
              ) : paper.pages[index - 1] ? (
                <ProductPage
                  campaign={renderJob.campaign}
                  settings={renderJob.settings}
                  page={paper.pages[index - 1]!}
                />
              ) : null}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
