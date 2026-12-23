import React, { useRef, useState } from "react";
import type { Artwork, Campaign, Product } from "../../domain/models";
import {
  effectiveProductArtworks,
  defaultProductArtworks,
} from "./productArtwork";
import { createPortal } from "react-dom";
import { ProductImageEditor } from "./ProductImageEditor";
import { bundleMemberByCode } from "./bundleMemberUpdates";
import { ImageUploadButton } from "./ImageUploadButton";
import { readBrochureImage as readImage } from "./brochureDraftImages";
import { t } from "./i18n";
import {
  patchProductArtwork,
  type ProductArtworkPatch,
} from "./productArtworkEdits";
import "../../styles/product-artwork-controls.css";
import {
  optionalProductLabelChoices,
  inferredCapacityKg,
  hasOptionalProductLabel,
  optionalProductLabelKind,
  setOptionalProductLabel,
} from "./optionalProductLabels";

export function ProductArtworkControls({
  product,
  onChange,
  initialEditingId,
  campaign = {},
}: {
  product: Product;
  initialEditingId?: string;
  campaign?: Partial<Campaign>;
  onChange: (
    field: keyof Product | ProductArtworkPatch,
    value?: Product[keyof Product],
  ) => void;
}) {
  const defaults = defaultProductArtworks(product, campaign);
  const saved = effectiveProductArtworks(product, campaign);
  const editableMembers = campaign.brochureWorkflowVersion === 1;
  const artworks: Artwork[] = editableMembers
    ? [...saved, ...defaults.filter((item) => item.type === "bundle-product" && !saved.some(({ id }) => id === item.id)).map((item) => ({ ...item, hidden: true }))]
    : saved;
  const latest = useRef(artworks);
  latest.current = artworks;
  const [editingId, setEditingId] = useState(initialEditingId);
  const editing = artworks.find(item => item.id === editingId);
  const member = editing?.memberCode != null ? bundleMemberByCode(product, editing.memberCode) : null;
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [capacityDraft, setCapacityDraft] = useState<{
    code: string;
    value: string;
  } | null>(null);
  const capacity =
    capacityDraft?.code === product.code
      ? capacityDraft.value
      : artworks
          .find(
            (item) =>
              optionalProductLabelKind(item) === "capacity" &&
              item.type === "text",
          )
          ?.text?.match(/\b(\d+(?:[.,]\d+)?)\s*kg\b/i)?.[1]
          ?.replace(",", ".") || inferredCapacityKg(product);
  const choices = optionalProductLabelChoices(product);
  const save = (next: Artwork[] | null) => onChange("productArtworks", next);
  const patch = (id: string, values: Partial<Artwork>) => {
    const changes = patchProductArtwork(product, latest.current, id, values);
    if (Object.hasOwn(changes, "bundleProducts")) onChange(changes);
    else save(changes.productArtworks || []);
  };
  const remove = (id: string) =>
    save(latest.current.filter((item) => item.id !== id));

  async function upload(file: File | undefined, id?: string) {
    if (uploading || !file) return;
    if (!file.type.startsWith("image/")) {
      setError(t("Choose an image file."));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError(t("Choose an image smaller than 12 MB."));
      return;
    }
    setError("");
    setUploading(true);
    try {
      const image = await readImage(file);
      if (id) {
        patch(id, { image, usesPrimaryImage: false, ...(editableMembers && { hidden: false }) });
      } else {
        save([
          ...latest.current,
          {
            id: crypto.randomUUID(),
            type: "image",
            label: file.name.replace(/\.[^.]+$/, "") || t("Additional image"),
            image,
            relativeTo: "product",
            x: 50,
            y: 50,
            width: 20,
          },
        ]);
      }
    } catch {
      setError(t("Could not read this image. Choose another file."));
    } finally {
      setUploading(false);
    }
  }

  return (
    <section
      className="product-artwork-controls"
      aria-label={t("Product images and feature badges")}
      aria-busy={uploading}
    >
      <div className="product-artwork-heading">
        <strong>{t("Product images and feature badges")}</strong>
        {defaults.length > 0 && (
          <button
            type="button"
            className="product-artwork-reset"
            onClick={() => save(null)}
          >
            {t("Reset feature defaults")}
          </button>
        )}
      </div>
      <p>
        {t(
          "Drag images and badges on the product to move or resize them. You can replace or remove each one.",
        )}
      </p>
      {choices.length > 0 && (
        <fieldset className="product-optional-labels">
          <legend>{t("Optional product labels")}</legend>
          {choices.map((kind) => (
            <label className="product-optional-label-choice" key={kind}>
              <input
                type="checkbox"
                checked={hasOptionalProductLabel(artworks, kind)}
                disabled={
                  kind === "capacity" &&
                  !hasOptionalProductLabel(artworks, kind) &&
                  !(
                    Number(capacity.replace(",", ".")) > 0 &&
                    Number(capacity.replace(",", ".")) <= 30
                  )
                }
                onChange={(event) =>
                  save(
                    setOptionalProductLabel(
                      latest.current,
                      kind,
                      event.target.checked,
                      capacity,
                    ),
                  )
                }
              />
              <span>
                {t(kind === "new-model" ? "New model" : "Capacity (kg)")}
              </span>
            </label>
          ))}
          {choices.includes("capacity") && (
            <label className="product-capacity-value">
              <span>{t("Capacity value (kg)")}</span>
              <input
                type="number"
                aria-label={t("Capacity value (kg)")}
                min="0.1"
                max="30"
                step="0.1"
                value={capacity}
                onChange={(event) => {
                  const value = event.target.value;
                  setCapacityDraft({ code: product.code, value });
                  if (
                    hasOptionalProductLabel(latest.current, "capacity") &&
                    Number(value) > 0 &&
                    Number(value) <= 30
                  )
                    save(
                      latest.current.map((item) =>
                        optionalProductLabelKind(item) === "capacity" &&
                        item.type === "text"
                          ? {
                              ...item,
                              text: `${Number(value)} kg`,
                              label: `${Number(value)} kg`,
                            }
                          : item,
                      ),
                    );
                }}
              />
              {!capacity && (
                <small>
                  {t("Enter the capacity before enabling its label.")}
                </small>
              )}
            </label>
          )}
        </fieldset>
      )}
      <div className="product-artwork-list">
        {artworks.map((artwork, index) => (
          <div className="product-artwork-control-item" key={artwork.id}>
            <div className="product-artwork-item-heading">
              <label>
                <span>{t("Image label")}</span>
                <input
                  value={artwork.label || ""}
                  aria-label={`${t("Image label")} ${index + 1}`}
                  onChange={(event) =>
                    patch(artwork.id, { label: event.target.value })
                  }
                />
              </label>
              {editableMembers && artwork.type === "bundle-product" && artwork.hidden ? (
                <button type="button" onClick={() => patch(artwork.id, { hidden: false })}>
                  {t("Restore image")}
                </button>
              ) : <button
                type="button"
                className="product-artwork-delete"
                aria-label={`${t("Remove artwork")}: ${artwork.label || index + 1}`}
                onClick={() => editableMembers && artwork.type === "bundle-product"
                  ? patch(artwork.id, { hidden: true }) : remove(artwork.id)}
              >
                ×
              </button>}
            </div>
            {optionalProductLabelKind(artwork) ? (
              <div className="product-label-style-fields">
                {artwork.type === "text" && (
                  <label>
                    <span>{t("Label text")}</span>
                    <input
                      value={artwork.text || ""}
                      onChange={(event) =>
                        patch(artwork.id, { text: event.target.value })
                      }
                    />
                  </label>
                )}
                <label>
                  <span>
                    {t(
                      artwork.type === "shape"
                        ? "Label background color"
                        : "Label text color",
                    )}
                  </span>
                  <input
                    type="color"
                    value={
                      /^#[0-9a-f]{6}$/i.test(
                        artwork.type === "shape"
                          ? artwork.fill || ""
                          : artwork.color || "",
                      )
                        ? artwork.type === "shape"
                          ? artwork.fill
                          : artwork.color
                        : "#ffffff"
                    }
                    onChange={(event) =>
                      patch(
                        artwork.id,
                        artwork.type === "shape"
                          ? {
                              fill: event.target.value,
                              color: event.target.value,
                            }
                          : { color: event.target.value },
                      )
                    }
                  />
                </label>
              </div>
            ) : editableMembers && artwork.type === "bundle-product" && artwork.memberCode != null && bundleMemberByCode(product, artwork.memberCode) ? (
              <button type="button" className="cs-button secondary" onClick={() => setEditingId(artwork.id)}>
                {!artwork.hidden && artwork.image && <img src={artwork.image} alt="" width="38" height="38" style={{objectFit:"contain"}} />}
                {t(artwork.hidden || !artwork.image ? "Upload product photo" : "Change image")}
              </button>
            ) : (
              <ImageUploadButton
                label={t("Replace product image or badge")}
                value={artwork.hidden ? undefined : artwork.image}
                onFile={(file) => upload(file, artwork.id)}
              />
            )}
            <div className="product-artwork-ranges">
              {(
                [
                  ["x", "Left", 0, 100, 50],
                  ["y", "Top", 0, 100, 50],
                  ["width", "Width", 1, 100, 20],
                ] as Array<
                  ["x" | "y" | "width", string, number, number, number]
                >
              ).map(([field, label, min, max, fallback]) => (
                <label key={field}>
                  <span>
                    {t(label)}
                    <output>
                      {Math.round(Number(artwork[field] ?? fallback))}%
                    </output>
                  </span>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step="1"
                    value={artwork[field] ?? fallback}
                    aria-label={`${t(label)}: ${artwork.label || index + 1}`}
                    onChange={(event) =>
                      patch(artwork.id, { [field]: Number(event.target.value) })
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <ImageUploadButton
        label={t("Add image to this product")}
        onFile={(file) => upload(file)}
        hint={t(
          "Additional images stay with this product. No AI preparation is required.",
        )}
      />
      {editing && member && createPortal(
        <ProductImageEditor
          key={editing.id}
          product={{...member, image: editing.image || member.image, showImage: !editing.hidden}}
          catalogProduct={member.catalogMissing ? undefined : member}
          readUpload={readImage}
          allowDefault
          onClose={() => setEditingId(undefined)}
          onSave={changes => {
            if (changes.showImage === false) {
              patch(editing.id, {hidden:true});
              return;
            }
            const update = patchProductArtwork(product, latest.current, editing.id, {
              image: changes.image, hidden: false, usesPrimaryImage: false,
            });
            const updated = bundleMemberByCode(update, member.code);
            if (updated) Object.assign(updated, changes);
            onChange(update);
          }}
        />, document.body)}
      {uploading && <small role="status">{t("Reading image…")}</small>}
      {error && (
        <p className="product-artwork-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
