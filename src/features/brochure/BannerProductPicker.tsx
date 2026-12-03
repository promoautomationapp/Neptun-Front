import { useDeferredValue, useMemo, useState } from "react";
import type { Campaign, Product } from "../../domain/models";
import { money, validOffer } from "./Brochure";
import { Button, Field, Modal, ProductImage } from "./Modals";
import { searchProducts } from "./productSearch";
import { t } from "./i18n";

const pageSize = 40;

export function BannerProductPicker({
  campaign,
  catalog,
  catalogLoading,
  onChoose,
  onClose,
}: {
  campaign: Campaign;
  catalog?: Product[];
  catalogLoading?: boolean;
  onChoose: (product: Product) => void;
  onClose: () => void;
}) {
  const brochureProducts = useMemo(() => {
    const products = [...campaign.products];
    const codes = new Set(products.map(({ code }) => code));
    for (const layers of Object.values(campaign.pageArtworks ?? {})) {
      for (const layer of layers) {
        const offer = layer.productBanner?.offer;
        if (!offer || codes.has(offer.code)) continue;
        products.push(offer);
        codes.add(offer.code);
      }
    }
    return products;
  }, [campaign.products, campaign.pageArtworks]);
  const [source, setSource] = useState<"brochure" | "catalog">(
    brochureProducts.length || !catalog ? "brochure" : "catalog",
  );
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(pageSize);
  const deferredQuery = useDeferredValue(query);
  const products = source === "catalog" && catalog ? catalog : brochureProducts;
  const results = useMemo(
    () => searchProducts(products, deferredQuery),
    [products, deferredQuery],
  );
  const loading = source === "catalog" && catalogLoading;

  return (
    <Modal title={t("Choose banner product")} onClose={onClose}>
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
          {results.slice(0, visible).map((product, index) => {
            const price = validOffer(product) ? product.sale : product.regular;
            return (
              <button
                key={`${product.id || product.code}:${index}`}
                className="cs-picker-result"
                type="button"
                onClick={() => onChoose(product)}
              >
                <div className="cs-mini-image">
                  <ProductImage product={product} />
                </div>
                <div>
                  <strong>{product.name}</strong>
                  <small>
                    {[product.brand, product.code].filter(Boolean).join(" · ")}
                  </small>
                </div>
                <b>{price && Number(price) > 0 ? `${money(price)} €` : ""}</b>
                <i aria-hidden="true">+</i>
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
      </div>
    </Modal>
  );
}
