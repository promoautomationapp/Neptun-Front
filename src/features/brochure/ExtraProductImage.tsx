import React, { useRef, useState } from "react";
import type { Artwork, Campaign, Product } from "../../domain/models";
import { readBrochureImage } from "./brochureDraftImages";
import { EditorIcon } from "./EditorIcon";
import { t } from "./i18n";
import { effectiveProductArtworks, isExtraProductImage, toggleImageDepth } from "./productArtwork";

export function useExtraProductImage({ product, campaign, save }: {
  product: Product;
  campaign: Campaign;
  save: (items: Artwork[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const items: Artwork[] = effectiveProductArtworks(product, campaign);
  const latest = useRef({ items, save });
  latest.current = { items, save };

  async function add(file: File) {
    setUploading(true);
    try {
      const image = await readBrochureImage(file);
      const { items, save } = latest.current;
      const count = items.filter(isExtraProductImage).length;
      const offset = (count % 5) * 4;
      save([...items, {
        id: crypto.randomUUID(),
        type: "image",
        label: file.name.replace(/\.[^.]+$/, "") || t("Additional image"),
        image,
        relativeTo: "product",
        x: 14 + offset,
        y: 18 + offset,
        width: 28,
        zIndex: 14,
      }]);
    } catch {
      window.alert(t("Could not read this image. Choose another file."));
    } finally {
      setUploading(false);
    }
  }

  const fileInput = (
    <input hidden data-export-hide="true" style={{ display: "none" }} type="file" ref={input} accept="image/*" onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (file) void add(file);
    }} />
  );
  const actions = <>
    <button type="button" disabled={uploading} onClick={() => input.current?.click()}>
      <EditorIcon name="plus" />
      {t("Add extra image")}
    </button>
    {items.map((item, index) => isExtraProductImage(item) && !item.hidden && (
      <button type="button" key={item.id ?? index}
        onClick={() => save(toggleImageDepth(items, index))}>
        <img draggable={false} src={item.image} alt="" width="24" height="24" style={{ objectFit: "contain" }} />
        <span style={{ overflowWrap: "anywhere" }}>
          {t((item.zIndex ?? 14) < 0 ? "Bring in front" : "Send behind product")} · {item.label}
        </span>
      </button>
    ))}
  </>;
  return { fileInput, actions };
}
