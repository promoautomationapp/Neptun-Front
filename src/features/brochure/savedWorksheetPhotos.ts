import type { Campaign, Product } from "../../domain/models";
import { normalizeApiDocument } from "../../api/client";
import { normalize } from "./utils";
import { retainPreparedProductPhoto } from "./productImagePreparationQueue";

// Index only authorized campaign snapshots. Match the actual variant, including
// storage and finish, never a different colour or a similarly named model.
function identity(product: Product) {
  const name = product.brochureVariants?.find(v => v.code === product.code)?.name || product.name;
  return product.code && name && product.brand
    ? JSON.stringify([String(product.code), normalize(product.brand), normalize(String(name)).replace(/\s+/g, " ")])
    : "";
}

export function reuseSavedPhotos(campaign: Campaign, accessible: readonly Campaign[], onImport = false) {
  if (campaign.brochureWorkflowVersion !== 1) return campaign;
  const source = campaign.products;
  const eligible = (p: Product) => p.showImage !== false && !p.brochureImageManual &&
    !p.skipAiCutout && !p.aiOriginalImage && !p.aiCutoutValidated && Boolean(identity(p)) &&
    (onImport ? !p.imageSearch : p.imageSearch?.status === "not_found" && !p.image && !p.imageUrl && !p.localImage);
  const members = (p: Product) => p.bundleProducts?.length ? p.bundleProducts : [p];
  const needed = new Set(source.flatMap(members).filter(eligible).map(identity));
  if (!needed.size) return campaign;
  const uploaded = (p: Product) => Boolean(p.brochureImageManual || p.skipAiCutout);
  const saved = new Map<string, Product>();
  for (const other of accessible.filter(c => !c.disabledAt && c.id !== campaign.id)
    .sort((a,b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))) {
    for (const offer of other.products || []) for (const photo of members(offer)) {
      if (!photo.image || photo.showImage === false || photo.aiCutoutValidated === false ||
          !/^\/api\/assets\/[a-f0-9-]{36}$/i.test(normalizeApiDocument(photo.image))) continue;
      const key = identity(photo);
      if (!needed.has(key)) continue;
      const current = saved.get(key);
      // A deliberate upload beats a newer automatic catalogue cutout.
      if (current && (uploaded(current) || !uploaded(photo))) continue;
      if (photo.brochureImageManual || photo.skipAiCutout || photo.aiCutoutValidated ||
          photo.aiReviewedImageSource === photo.image) saved.set(key, photo);
    }
  }
  const apply = (p: Product): Product => {
    if (!eligible(p)) return p;
    const previous = saved.get(identity(p));
    if (!previous?.image) return p;
    if (previous.aiCutoutValidated && !previous.brochureImageManual && !previous.skipAiCutout)
      return retainPreparedProductPhoto(previous, p);
    // Reuse only the base R2 photo. Screen overlays, crop, rotation, placement,
    // details and prices belong to the new brochure.
    return { ...p, image: previous.image, skipAiCutout: true,
      ...(previous.brochureImageManual ? { brochureImageManual: true } : {}) };
  };
  const products = source.map(p => {
    if (!p.bundleProducts?.length) return apply(p);
    const bundleProducts = p.bundleProducts.map(apply);
    if (bundleProducts.every((m,i) => m === p.bundleProducts![i])) return p;
    return { ...p, bundleProducts,
      image: p.image === p.bundleProducts[0]?.image ? bundleProducts[0]?.image : p.image,
      productArtworks: p.productArtworks?.map(item => {
        const index = p.bundleProducts!.findIndex(m => m.code === item.memberCode);
        return item.type === "bundle-product" && index >= 0 && item.image === p.bundleProducts![index]?.image
          ? { ...item, image: bundleProducts[index]?.image } : item;
      }) };
  });
  return products.every((p,i) => p === source[i]) ? campaign : { ...campaign, products };
}
