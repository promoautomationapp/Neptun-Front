import React, { useState } from "react";
import type { Product } from "../../domain/models";
import { OfferColorFields, ProductColorFields } from "./ProductColorControls";
import { t } from "./i18n";

function offerKey(product: Product): string {
  return JSON.stringify([
    product.code,
    product.brochureVariants?.map((variant) => variant.code),
    product.bundleProducts?.map(offerKey),
  ]);
}

export function usePickerColors() {
  const [overrides, setOverrides] = useState<Record<string, Partial<Product>>>(
    {},
  );
  return {
    apply(products: readonly Product[]) {
      return products.map((product) => {
        const changes = overrides[offerKey(product)];
        return changes ? { ...product, ...changes } : product;
      });
    },
    edit(product: Product, changes: Partial<Product>) {
      const key = offerKey(product);
      setOverrides((previous) => ({
        ...previous,
        [key]: { ...previous[key], ...changes },
      }));
    },
    reset() {
      setOverrides({});
    },
  };
}

export function PickerColorChoices({
  products,
  onChange,
  banner = false,
}: {
  products: readonly Product[];
  banner?: boolean;
  onChange: (product: Product, changes: Partial<Product>) => void;
}) {
  const [selectedKey, setSelectedKey] = useState("");
  const selected =
    products.find((product) => offerKey(product) === selectedKey) ??
    products[0];
  if (!selected) return null;
  const Fields = banner ? ProductColorFields : OfferColorFields;
  return (
    <details className="cs-picker-color-choices">
      <summary>{t("Manage color circles")}</summary>
      <label className="cs-field">
        <span>{t("Product")}</span>
        <select
          value={offerKey(selected)}
          onChange={(event) => setSelectedKey(event.currentTarget.value)}
        >
          {products.map((product) => (
            <option key={offerKey(product)} value={offerKey(product)}>
              {product.name} · {product.code}
            </option>
          ))}
        </select>
      </label>
      <Fields
        key={offerKey(selected)}
        product={selected}
        onChange={(changes) => onChange(selected, changes)}
      />
    </details>
  );
}
