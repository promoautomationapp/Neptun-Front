import React from "react";
import { ProductDetailBlock } from "./ProductDetailBlock";
import { brandLogoFor, brochureBrandLogoSource, brochureBrandName, BUILTIN_BRAND_LOGOS, normalizeBrandLogoName } from "./brandLogos";
import { readImage } from "./utils";
import { t } from "./i18n";
import { useImagePicker } from "./ImagePickerProvider";
import { isAppleProduct } from "./productTypes";
import { isBlackFridayBrochure } from "./blackFridayDesign";
import { BundleBrandArtwork } from "./BundleBrandArtwork";

import type { Campaign, Product } from "../../domain/models";
interface Props {
  campaign: Campaign;
  product: Product;
  placedLogo?: boolean;
  onChange?: (field: keyof Product, value: Product[keyof Product]) => void;
}
export function ProductBrandArtwork({ campaign, product, placedLogo, onChange }: Props) {
  const upload = React.useRef<HTMLInputElement>(null);
  const chooseImage = useImagePicker();
  const [error, setError] = React.useState("");
  const name = brochureBrandName(product);
  const [unavailable, setUnavailable] = React.useState<string[]>([]);
  const key = normalizeBrandLogoName(name);
  const source = [
    product.brandLogo,
    brandLogoFor(campaign, name),
    brandLogoFor(null, name),
    key === "PHILIPS" ? "/brochure-presets/brands/philips.png" : BUILTIN_BRAND_LOGOS[key],
    name && product.brandImageUrl,
  ].map((url) => brochureBrandLogoSource(url || ""))
    .find((url) => url && !unavailable.includes(url));
  const defaultLogoSize = !product.detailBlockPlacements?.__brand;
  const brand = name.toUpperCase();
  if (placedLogo) return (
    <ProductDetailBlock product={product} detailKey="__brand" className="brochure-brand-artwork">
      <strong className="brochure-brand-mark" aria-hidden="true" />
    </ProductDetailBlock>
  );
  // Apple uses a separate page/offer Authorised Reseller mark. A saved source logo
  // is not a request to repeat it on every offer; staff can explicitly restore it.
  if (
    isAppleProduct(product) &&
    (campaign.brochureReferenceDesign?.startsWith("drilonin-") ||
      (isBlackFridayBrochure(campaign) && product.hideBrandLogo !== false))
  )
    return null;
  if (product.hideBrandLogo)
    return onChange ? (
      <button
        type="button"
        className="brand-artwork-restore"
        data-export-hide="true"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => onChange("hideBrandLogo", false)}
      >
        {t("Restore brand logo")}
      </button>
    ) : null;
  async function replace(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) {
      setError(t("Choose an image under 12 MB."));
      return;
    }
    try {
      onChange?.("brandLogo", await readImage(file));
      setError("");
    } catch {
      setError(t("Could not read this image."));
    }
  }
  function choose() {
    if (!onChange) return;
    if (!chooseImage) {
      upload.current?.click();
      return;
    }
    chooseImage({
      source,
      title: `${t("Replace brand logo")}: ${name || product.name}`,
      kind: "logo",
      onSelect: (image) => {
        onChange("brandLogo", image);
        setError("");
      },
    });
  }
  return (
    <ProductDetailBlock
      product={product}
      detailKey="__brand"
      className="brochure-brand-artwork"
      onChange={onChange}
      onEdit={onChange ? choose : undefined}
      onRemove={onChange ? () => onChange("hideBrandLogo", true) : undefined}
    >
      <strong
        className="brochure-brand-mark"
        data-auto-mark={campaign.brochureWorkflowVersion === 1 && defaultLogoSize && source ? key : undefined}
        data-small-wordmark={campaign.brochureWorkflowVersion === 1 && defaultLogoSize &&
          (brand === "KRUPS" || brand === "PHILIPS" || brand === "SPAWN") ? brand : undefined}
        data-logo-image={source ? "true" : undefined}
        data-samsung-default-size={
          defaultLogoSize && brand === "SAMSUNG" ? "true" : undefined
        }
        data-fuego-default-size={
          defaultLogoSize && brand === "FUEGO" ? "true" : undefined
        }
        data-sony-default-size={
          defaultLogoSize && brand === "SONY" ? "true" : undefined
        }
      >
        {source ? (
          <img
            src={source}
            data-catalog-brand-image={source === product.brandImageUrl && source !== product.brandLogo || undefined}
            alt={name || "NEPTUN"}
            loading="eager"
            draggable={false}
            onError={() => setUnavailable((failed) => [...failed, source])}
          />
        ) : product.bundleProducts?.length ? <BundleBrandArtwork campaign={campaign} product={product} /> : null}
      </strong>
      {onChange && (
        <input
          ref={upload}
          data-export-hide="true"
          type="file"
          accept="image/*"
          aria-label={`${t("Replace brand logo")}: ${product.name}`}
          hidden
          onChange={(event) => {
            replace(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      )}
      {error && (
        <small role="alert" data-export-hide="true">
          {error}
        </small>
      )}
    </ProductDetailBlock>
  );
}
