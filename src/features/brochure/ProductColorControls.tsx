import { useState } from "react";
import { Modal } from "../../components/Modal";
import type { BrochureColorSwatch, Product } from "../../domain/models";
import { ColorField } from "./ColorField";
import { EditorIcon } from "./EditorIcon";
import { updateBundleMember } from "./bundleMemberUpdates";
import { productColors } from "./colors";
import { t } from "./i18n";
import { showProductColors } from "./worksheetDisplay";
import { worksheetColorGroup } from "./campaignColorVariants";
import "../../styles/product-color-controls.css";

type ColorChanges = Pick<
  Partial<Product>,
  "hideColors" | "brochureColorSwatches"
>;

export function ProductColorFields({
  product,
  onChange,
  automaticColors,
}: {
  product: Product;
  onChange: (changes: ColorChanges) => void;
  automaticColors?: BrochureColorSwatch[];
}) {
  const colors =
    product.brochureColorSwatches === undefined && automaticColors
      ? automaticColors
      : productColors(product);
  const visible = showProductColors(product, colors.length);
  const automatic =
    product.brochureColorSwatches === undefined &&
    product.hideColors === undefined;
  const swatches = colors.map((color) => ({
    ...color,
    id: color.id || color.name,
    variantCode:
      color.variantCode ??
      product.brochureVariants?.find(
        ({ color: variant }) => variant?.name === color.name,
      )?.code,
  }));
  const save = (next: BrochureColorSwatch[]) =>
    onChange({ brochureColorSwatches: next });
  const edit = (index: number, changes: Partial<BrochureColorSwatch>) =>
    save(
      swatches.map((color, i) =>
        i === index ? { ...color, ...changes } : color,
      ),
    );

  return (
    <div className="cs-product-color-controls">
      <label className="cs-product-color-toggle">
        <input
          type="checkbox"
          checked={visible}
          disabled={!colors.length}
          onChange={(event) =>
            onChange({ hideColors: !event.currentTarget.checked })
          }
        />
        {t("Show color circles")}
      </label>
      {swatches.map(({ id, name, hex }, index) => (
        <div className="cs-product-color-swatch" key={id}>
          <ColorField
            compact
            value={hex}
            label={`${t("Color")} ${index + 1}`}
            onChange={(hex) => edit(index, { hex })}
          />
          <input
            type="text"
            value={name}
            aria-label={`${t("Color name")} ${index + 1}`}
            maxLength={80}
            onChange={(event) =>
              edit(index, { name: event.currentTarget.value })
            }
          />
          <button
            type="button"
            className="cs-icon-button"
            title={t("Remove color circle")}
            aria-label={`${t("Remove color circle")} ${index + 1}`}
            onClick={() => save(swatches.filter((_, i) => i !== index))}
          >
            <EditorIcon name="trash" />
          </button>
        </div>
      ))}
      <div className="cs-actions">
        <button
          type="button"
          className="cs-button secondary"
          onClick={() =>
            onChange({
              brochureColorSwatches: [
                ...swatches,
                { id: crypto.randomUUID(), name: t("Color"), hex: "#205184" },
              ],
              hideColors: false,
            })
          }
        >
          {t("Add color circle")}
        </button>
        <button
          type="button"
          className="cs-button secondary"
          disabled={automatic}
          onClick={() =>
            onChange({
              brochureColorSwatches: undefined,
              hideColors: undefined,
            })
          }
        >
          {t("Restore automatic colors")}
        </button>
      </div>
    </div>
  );
}

function leafMembers(product: Product): Product[] {
  return product.bundleProducts?.length
    ? product.bundleProducts.flatMap(leafMembers)
    : [product];
}

export function OfferColorFields({
  product,
  onChange,
}: {
  product: Product;
  onChange: (changes: Partial<Product>) => void;
}) {
  const [selected, setSelected] = useState("");
  const group = worksheetColorGroup(product);
  const members =
    product.bundleProducts?.length && !group ? leafMembers(product) : [];
  const member = members.find((item) => item.code === selected) ?? members[0];
  if (!member)
    return (
      <ProductColorFields
        product={product}
        onChange={onChange}
        automaticColors={group?.colors}
      />
    );
  return (
    <>
      <label className="cs-product-color-toggle">
        <input
          type="checkbox"
          checked={product.hideColors !== true}
          onChange={(event) =>
            onChange({ hideColors: !event.currentTarget.checked })
          }
        />
        {t("Show color circles for this offer")}
      </label>
      <label className="cs-field">
        <span>{t("Product")}</span>
        <select
          value={member.code}
          onChange={(event) => setSelected(event.currentTarget.value)}
        >
          {members.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <ProductColorFields
        key={member.code}
        product={member}
        onChange={(changes) =>
          onChange({
            bundleProducts: updateBundleMember(product, member.code, changes),
          })
        }
      />
    </>
  );
}

export function ProductColorEditor({
  product,
  onChange,
  onClose,
}: {
  product: Product;
  onChange: (changes: Partial<Product>) => void;
  onClose: () => void;
}) {
  return (
    <Modal title={t("Color circles")} kicker={product.name} onClose={onClose}>
      <OfferColorFields product={product} onChange={onChange} />
      <div className="cs-modal-actions">
        <button type="button" className="cs-button primary" onClick={onClose}>
          {t("Done")}
        </button>
      </div>
    </Modal>
  );
}
