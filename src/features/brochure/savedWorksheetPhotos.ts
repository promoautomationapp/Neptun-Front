import { isCatalogAppliance } from "./applianceCatalogPhotos";
import { screenArtworkForPhotoChange, screenPhotoSource } from "./screenGeometry";
import { z } from "zod";
import type { Campaign, Product } from "../../domain/models";
import { normalizeApiDocument, request } from "../../api/client";

function sku(product: Product) {
  const code = String(product.code ?? "")
    .trim()
    .toUpperCase();
  return !code || code.length > 160 || /^EXCEL-|^—$/.test(code) ? "" : code;
}

const members = (p: Product) =>
  p.bundleProducts?.length ? p.bundleProducts : [p];

function eligible(p: Product) {
  return (
    Boolean(sku(p)) &&
    p.showImage !== false &&
    !p.brochureImageManual &&
    !p.skipAiCutout &&
    !p.aiOriginalImage &&
    p.aiCutoutValidated === undefined &&
    !(
      p.image &&
      (p.aiReviewedImageSource === p.image ||
        Object.values(p.excelSource?.cells || {}).includes(p.image))
    )
  );
}

// An offer's main image and its movable member layers must stay in sync.
// Never replace a separately edited layer or copy artwork from another design.
function mapPhotos(source: Product[], apply: (p: Product) => Product) {
  const products = source.map((p) => {
    if (!p.bundleProducts?.length) return apply(p);
    const bundleProducts = p.bundleProducts.map(apply);
    if (bundleProducts.every((m, i) => m === p.bundleProducts![i])) return p;
    return {
      ...p,
      bundleProducts,
      image:
        !p.brochureImageManual && p.image === p.bundleProducts[0]?.image
          ? bundleProducts[0]?.image
          : p.image,
      productArtworks: p.productArtworks?.map((item) => {
        const index = p.bundleProducts!.findIndex(
          (m) => m.code === item.memberCode,
        );
        return item.type === "bundle-product" &&
          index >= 0 &&
          item.image === p.bundleProducts![index]?.image
          ? { ...item, image: bundleProducts[index]?.image }
          : item;
      }),
    };
  });
  return products.every((p, i) => p === source[i]) ? source : products;
}

const photoSchema = z.object({
  code: z.string(),
  image: z.string().regex(/^\/api\/assets\/[a-f0-9-]{36}$/i),
  original: z.string().nullable(),
  manual: z.boolean(),
  prepared: z.boolean(),
});
type Photo = z.infer<typeof photoSchema>;

function withPhoto(p: Product, photo: Photo): Product {
  const next = { ...p, image: photo.image };
  if (p.screenArtwork)
    next.screenArtwork = screenArtworkForPhotoChange(p.screenArtwork, screenPhotoSource(p), photo.image);
  delete next.imageSearch;
  if (photo.prepared) {
    Object.assign(next, {
      aiCutoutValidated: true,
      aiCutoutValidationVersion: 1,
      aiAnnotationCleanup: true,
      aiInchesEmbedded: false,
      ...(photo.original
        ? { aiOriginalImage: photo.original }
        : { aiReviewedImageSource: photo.image }),
    });
  }
  if (photo.manual) {
    next.skipAiCutout = true;
    next.brochureImageManual = true;
    if (!photo.prepared) next.aiReviewedImageSource = photo.image;
  }
  return next;
}

// Read a whole worksheet before starting any paid searches. Positive search
// results are source photos only and go through the usual cutout validation.
export async function reuseImportedProductPhotos(
  products: Product[],
  signal: AbortSignal,
) {
  const items = new Map<
    string,
    { code: string; brand: string; name: string }
  >();
  const conflicts = new Set<string>();
  for (const p of products.flatMap(members)) {
    if (!eligible(p) || p.imageSearch) continue;
    const code = sku(p);
    const brand = String(p.brand ?? "")
      .trim()
      .toUpperCase()
      .slice(0, 160);
    const prior = items.get(code);
    if (prior?.brand && brand && prior.brand !== brand) conflicts.add(code);
    if (!prior || !prior.brand)
      items.set(code, {
        code,
        brand,
        name: [p.name, p.subcategory, p.category]
          .filter(Boolean)
          .join(" ")
          .slice(0, 600),
      });
  }
  const inputs = [...items.values()].filter(
    (item) => !conflicts.has(item.code),
  );
  const saved = new Map<string, Photo>();
  for (let i = 0; i < inputs.length; i += 200) {
    const hits = await request(
      "/api/ai/product-photos/reuse",
      z.object({ items: z.array(photoSchema) }),
      {
        method: "POST",
        body: { items: inputs.slice(i, i + 200) },
        timeoutMs: 12000,
        signal,
      },
    );
    for (const hit of hits.items) saved.set(hit.code, hit);
  }
  return mapPhotos(products, (p) => {
    const hit = saved.get(sku(p));
    if (!hit || !eligible(p) || p.imageSearch) return p;
    if (!hit.manual && !hit.prepared && (p.image || p.localImage || p.imageUrl))
      return p;
    // Older imports selected a side view even when the primary was frontal.
    // Do not let that automatic cutout preempt the new gallery choice.
    if (!hit.manual && p.image && isCatalogAppliance(p) &&
        hit.original !== p.image && hit.image !== p.image) return p;
    return withPhoto(p, hit);
  });
}

// Recover old search misses in the editor/export from already authorized
// snapshots. A deliberately hidden photo or an explicit replacement wins.
export function reuseSavedPhotos(
  campaign: Campaign,
  accessible: readonly Campaign[],
) {
  if (campaign.brochureWorkflowVersion !== 1) return campaign;
  const missing = (p: Product) =>
    p.imageSearch?.status === "not_found" &&
    !p.image &&
    !p.imageUrl &&
    !p.localImage &&
    eligible(p);
  const needed = new Set(
    campaign.products.flatMap(members).filter(missing).map(sku),
  );
  if (!needed.size) return campaign;
  const saved = new Map<string, Product[]>();
  for (const other of accessible
    .filter((c) => !c.disabledAt && c.id !== campaign.id)
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))) {
    for (const offer of other.products || [])
      for (const p of members(offer)) {
        const key = sku(p);
        if (
          !needed.has(key) ||
          !p.image ||
          p.showImage === false ||
          p.brochurePhotoLocalOnly ||
          p.aiCutoutValidated === false ||
          !/^\/api\/assets\/[a-f0-9-]{36}$/i.test(normalizeApiDocument(p.image))
        )
          continue;
        if (!(
          p.brochureImageManual ||
          p.skipAiCutout ||
          p.aiReviewedImageSource === p.image ||
          (p.aiCutoutValidated && (p.aiCutoutValidationVersion || 0) >= 1)
        ))
          continue;
        const list = saved.get(key) || [];
        list.push(p);
        saved.set(key, list);
      }
  }
  const products = mapPhotos(campaign.products, (p) => {
    if (!missing(p)) return p;
    const candidates = saved
      .get(sku(p))
      ?.filter(
        (photo) =>
          !photo.brand ||
          !p.brand ||
          photo.brand.trim().toUpperCase() === p.brand.trim().toUpperCase(),
      );
    const prior =
      candidates?.filter(photo => photo.brochurePhotoDefault?.image === photo.image)
        .sort((a, b) => (b.brochurePhotoDefault?.chosenAt || "").localeCompare(a.brochurePhotoDefault?.chosenAt || ""))[0] ||
      candidates?.find(
        (photo) => photo.brochureImageManual || photo.skipAiCutout,
      ) || candidates?.[0];
    if (!prior?.image) return p;
    return withPhoto(p, {
      code: sku(p),
      image: prior.image,
      original: prior.aiOriginalImage || null,
      manual: Boolean(
        prior.brochureImageManual ||
        prior.skipAiCutout ||
        !prior.aiCutoutValidated,
      ),
      prepared: Boolean(prior.aiCutoutValidated),
    });
  });
  return products === campaign.products ? campaign : { ...campaign, products };
}
