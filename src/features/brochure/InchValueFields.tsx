import React, { useState } from "react";
import type { Product } from "../../domain/models";
import { t } from "./i18n";
import { otherScreenInches, tvScreenInches } from "./tvSpecs";
import { tvInchesEmbedded } from "./imageReview";
import { updateBundleMember } from "./bundleMemberUpdates";

function InchValue({ product, anchored, member, save }: {
  product: Product;
  anchored: boolean;
  member: boolean;
  save: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const tv = tvScreenInches(product, anchored);
  const generated = tv || otherScreenInches(product, anchored);
  if (!generated || (tv && tvInchesEmbedded(product) && !product.screenArtwork?.image)) return null;
  const manual = product.screenLabelInches;
  return (
    <div className="cs-inch-value">
      <label>
        <span>{t("Screen size (inches)")}{member && <small>{product.name}</small>}</span>
        <input type="text" inputMode="decimal" autoComplete="off"
          value={draft ?? String(manual ?? generated)}
          onFocus={event => event.currentTarget.select()}
          onChange={event => {
            const text = event.currentTarget.value.trim().replace(/[″”"]$/, "");
            if (!/^\d{0,3}([.,]\d{0,2})?$/.test(text)) return;
            setDraft(text);
            const value = Number(text.replace(",", "."));
            if (value > 0 && value !== (manual ?? generated)) save(value);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={event => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
      </label>
      <button type="button" disabled={manual == null}
        onClick={() => { setDraft(null); save(undefined); }}>
        {t("Automatic")} · {generated}″
      </button>
    </div>
  );
}

export function InchValueFields({ product, anchored, onChange }: {
  product: Product;
  anchored: boolean;
  onChange: (field: keyof Product, value: Product[keyof Product]) => void;
}) {
  function fields(item: Product): React.ReactNode {
    return (
      <React.Fragment key={item.code}>
        <InchValue product={item} anchored={anchored} member={item !== product}
          save={screenLabelInches => item === product
            ? onChange("screenLabelInches", screenLabelInches)
            : onChange("bundleProducts", updateBundleMember(product, item.code, { screenLabelInches }))}
        />
        {item.bundleProducts?.map(fields)}
      </React.Fragment>
    );
  }
  return fields(product);
}
