import { bannerPriceSources, withBannerPrice } from "./bannerPricing";
import { useDeferredValue, useMemo, useState } from "react";
import type { Campaign, Product } from "../../domain/models";
import { money, validOffer } from "./Brochure";
import { Button, Field, Modal, ProductImage } from "./Modals";
import { searchProducts } from "./productSearch";
import { bannerOffers } from "./pageBanners";
import { createBundleOffer, importCode } from "./productBundles";
import { commonProductInstallmentCount } from "./productInstallment";
import { parsePrice } from "./utils";
import { t } from "./i18n";
import { PickerColorChoices, usePickerColors } from "./PickerColorChoices";

const pageSize = 40;

export function BannerProductPicker({
  campaign,
  catalog,
  catalogLoading,
  selectedProducts = [],
  onChoose,
  onClose,
}: {
  campaign: Campaign;
  catalog?: Product[];
  catalogLoading?: boolean;
  selectedProducts?: Product[];
  onChoose: (products: Product[]) => void;
  onClose: () => void;
}) {
  const prices = useMemo(() => bannerPriceSources(campaign),
    [campaign.products, campaign.brochureRecovery, campaign.removedBannerOffers]);
  const { brochureProducts, removedCodes } = useMemo(() => {
    const active = new Map(campaign.products.map(product => [importCode(product.code), product]));
    for (const layers of Object.values(campaign.pageArtworks ?? {})) {
      for (const layer of layers) {
        for (const { offer } of bannerOffers(layer)) {
          const code = importCode(offer.code);
          if (!active.has(code)) active.set(code, offer);
        }
      }
    }
    const removed = new Map<string, Product>();
    const include = (product: Product) => {
      const code = importCode(product.code);
      if (code && !active.has(code) && !removed.has(code)) removed.set(code, product);
    };
    [...(campaign.removedBannerOffers ?? [])].reverse().forEach(include);
    for (const entry of [...(campaign.brochureRecovery ?? [])].reverse()) {
      entry.products?.forEach(include);
      for (const layer of entry.artwork ?? [])
        for (const { offer } of bannerOffers(layer)) include(offer);
    }
    return {
      brochureProducts: [...removed.values(), ...active.values()],
      removedCodes: new Set(removed.keys()),
    };
  }, [campaign.products, campaign.pageArtworks, campaign.brochureRecovery, campaign.removedBannerOffers]);
  const [source, setSource] = useState<"brochure" | "catalog">(
    brochureProducts.length || !catalog ? "brochure" : "catalog",
  );
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(pageSize);
  const [selected, setSelected] = useState(selectedProducts);
  const pickerColors = usePickerColors();
  const [collaboration, setCollaboration] = useState(false);
  const [price, setPrice] = useState("");
  const [savingMode, setSavingMode] = useState<"amount" | "percentage">(
    "percentage",
  );
  const multi = campaign.brochureWorkflowVersion === 1;
  const members =
    collaboration && selected.length > 1
      ? [
          ...new Map(
            selected
              .flatMap((product) =>
                product.bundleProducts?.length
                  ? product.bundleProducts
                  : [product],
              )
              .map((product) => [importCode(product.code), product]),
          ).values(),
        ]
      : [];
  const bundle = members.length > 1 ? createBundleOffer(members) : undefined;
  const sale = parsePrice(price);
  const validBundle =
    bundle &&
    sale > 0 &&
    (Number(bundle.regular) <= 0 || sale <= Number(bundle.regular));
  const deferredQuery = useDeferredValue(query);
  const products = source === "catalog" && catalog ? catalog : brochureProducts;
  const results = useMemo(
    () => searchProducts(products, deferredQuery),
    [products, deferredQuery],
  );
  const loading = source === "catalog" && catalogLoading;

  return (
    <Modal
      title={t(multi ? "Choose banner products" : "Choose banner product")}
      onClose={onClose}
    >
      <div className="cs-banner-product-picker">
        {catalog && (
          <div
            className="cs-actions"
            role="group"
            aria-label={t("Product source")}
          >
            <Button
              tone={source === "brochure" ? "primary" : "secondary"}
              aria-pressed={source === "brochure"}
              onClick={() => {
                setSource("brochure");
                setVisible(pageSize);
              }}
            >
              {t("From this brochure")}
            </Button>
            <Button
              tone={source === "catalog" ? "primary" : "secondary"}
              aria-pressed={source === "catalog"}
              onClick={() => {
                setSource("catalog");
                setVisible(pageSize);
              }}
            >
              {t("From catalog")}
            </Button>
          </div>
        )}
        <Field label={t("Search by name or code")}>
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setVisible(pageSize);
            }}
          />
        </Field>
        <div className="cs-picker-results cs-banner-product-results">
          {results.slice(0, visible).map((row, index) => {
            const product = withBannerPrice(row, prices, source === "catalog");
            const price = validOffer(product) ? product.sale : product.regular;
            const checked = selected.some(({ code }) => code === product.code);
            return (
              <button
                key={`${product.id || product.code}:${index}`}
                className="cs-picker-result"
                type="button"
                aria-pressed={multi ? checked : undefined}
                onClick={() =>
                  multi
                    ? setSelected((items) =>
                        checked
                          ? items.filter(({ code }) => code !== product.code)
                          : [...items, product],
                      )
                    : onChoose([product])
                }
              >
                <div className="cs-mini-image">
                  <ProductImage product={product} />
                </div>
                <div>
                  <strong>{product.name}</strong>
                  <small>
                    {[product.brand, product.code,
                      source === "brochure" && removedCodes.has(importCode(product.code)) && t("Previously removed"),
                    ].filter(Boolean).join(" · ")}
                  </small>
                </div>
                <b>{price && Number(price) > 0 ? `${money(price)} €` : ""}</b>
                <i aria-hidden="true">{checked ? "✓" : "+"}</i>
              </button>
            );
          })}
          {!results.length && (
            <p className="cs-empty-mini" role="status">
              {t(
                loading
                  ? "Loading products…"
                  : "No matching products. Try a different search.",
              )}
            </p>
          )}
        </div>
        {results.length > visible && (
          <Button onClick={() => setVisible((count) => count + pageSize)}>
            {t("Show more products")}
          </Button>
        )}
        {multi && (
          <div className="cs-banner-selection">
            {selected.length > 0 && (
              <ul aria-label={t("Selected products")}>
                {selected.map((product) => (
                  <li key={product.code}>
                    <span>{product.name}</span>
                    <Button
                      onClick={() =>
                        setSelected((items) =>
                          items.filter(({ code }) => code !== product.code),
                        )
                      }
                    >
                      {t("Remove")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {selected.length > 1 && (
              <label>
                <input
                  type="checkbox"
                  checked={collaboration}
                  onChange={(event) => setCollaboration(event.target.checked)}
                />{" "}
                {t("Combine into one offer")}
              </label>
            )}
            {bundle && (
              <>
                <Field label={t("New offer price")}>
                  <input
                    type="number"
                    min="0.01"
                    max={Number(bundle.regular) || undefined}
                    step="0.01"
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                  />
                  {Number(bundle.regular) > 0 && (
                    <small>
                      {t("Regular price")} {money(bundle.regular)} €
                    </small>
                  )}
                </Field>
                <Field label={t("Show savings as")}>
                  <select
                    value={savingMode}
                    onChange={(event) =>
                      setSavingMode(
                        event.target.value === "amount"
                          ? "amount"
                          : "percentage",
                      )
                    }
                  >
                    <option value="percentage">{t("Discount %")}</option>
                    <option value="amount">{t("Save €")}</option>
                  </select>
                </Field>
              </>
            )}
            <PickerColorChoices
              banner
              products={pickerColors.apply(bundle ? [bundle] : selected)}
              onChange={pickerColors.edit}
            />
            <Button
              tone="primary"
              disabled={
                !selected.length ||
                (selected.length > 1 && collaboration && !validBundle)
              }
              onClick={() =>
                onChoose(pickerColors.apply(
                  bundle
                    ? [
                        {
                          ...bundle,
                          sale,
                          savingMode,
                          brochureInstallmentCount:
                            commonProductInstallmentCount(members),
                        },
                      ]
                    : selected,
                ))
              }
            >
              {t("Use selected products")}
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
