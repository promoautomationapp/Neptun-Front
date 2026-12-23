import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Campaign, Product } from "../../src/domain/models";
import { inheritUploadedBrandLogos, placedBrandLogo } from "../../src/features/brochure/campaignBrandLogos";
import { ProductCard } from "../../src/features/brochure/Brochure";
import { BrandLogoManager } from "../../src/features/brochure/BrandLogoManager";
import { ProductBrandArtwork } from "../../src/features/brochure/ProductBrandArtwork";
import { BUILTIN_BRAND_LOGOS } from "../../src/features/brochure/brandLogos";
import { setLanguage } from "../../src/features/brochure/i18n";

afterEach(() => {
  cleanup();
  setLanguage("sq");
});

it("explicitly applies an already prepared logo over BF per-product SVGs and matching set members", () => {
  setLanguage("en");
  const campaign: Campaign = {
    id: "bf",
    name: "BF",
    brandLogoColor: "#663399",
    products: [
      {
        code: "cover",
        name: "TV",
        brand: "LG",
        brandLogo: "/brochure-presets/black-friday/brands/p01-01.svg",
        brochurePage: 1,
      },
      {
        code: "inside",
        name: "TV",
        brand: "lg",
        brandLogo: "/brochure-presets/black-friday/brands/p03-04.svg",
        brochurePage: 3,
      },
      {
        code: "set",
        name: "Set",
        brand: "BEKO / LG",
        bundleProducts: [
          {
            code: "member",
            name: "LG TV",
            brand: "LG",
            brandLogo: "/source-member.svg",
          },
          {
            code: "beko",
            name: "Beko TV",
            brand: "BEKO",
            brandLogo: "/beko.svg",
          },
        ],
      },
    ],
  };
  const update = vi.fn((mutate) => mutate(campaign));
  const content = () => (
    <>
      <BrandLogoManager campaign={campaign} onUpdate={update} />
      <ProductBrandArtwork
        campaign={campaign}
        product={campaign.products![0]!}
      />
    </>
  );
  const view = render(content());
  view.container.querySelector<HTMLDetailsElement>("details")!.open = true;
  fireEvent.click(view.getByRole("button", { name: "LG" }));
  fireEvent.click(view.getByRole("button", { name: "Use prepared logo" }));
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(
    view.getByRole("button", { name: "Apply to all LG products" }),
  );
  view.rerender(content());
  expect(update).toHaveBeenCalledOnce();
  expect(campaign.brandLogos?.LG).toBe(BUILTIN_BRAND_LOGOS.LG);
  expect(campaign.products![0]!.brandLogo).toBe(BUILTIN_BRAND_LOGOS.LG);
  expect(campaign.products![1]!.brandLogo).toBe(BUILTIN_BRAND_LOGOS.LG);
  expect(campaign.products![2]!.bundleProducts![0]!.brandLogo).toBe(
    BUILTIN_BRAND_LOGOS.LG,
  );
  expect(campaign.products![2]!.bundleProducts![1]!.brandLogo).toBe(
    "/beko.svg",
  );
  expect(campaign.brandLogoColor).toBe("#663399");
  expect(
    view.container
      .querySelector(".brochure-brand-artwork img")
      ?.getAttribute("src"),
  ).toBe(BUILTIN_BRAND_LOGOS.LG);
  expect(view.getByRole("status").textContent).toContain("this brochure");
});
it("prints the positioned upload once and reuses its asset in a new brochure", () => {
  const image = "/api/assets/00000000-0000-4000-8000-000000000001";
  const logo = { id: "placed", type: "image", relativeTo: "product", image, label: "RAZER-LOGO", x: 5, y: 42, width: 32 } as const;
  const product: Product = { code: "mouse", name: "Mouse", brand: "Razer", productArtworks: [logo] };
  const previous: Campaign = { id: "previous", name: "Offers", products: [product] };
  const view = render(<ProductCard campaign={previous} product={product} priceLogo="" installments={12} />);
  expect(view.container.querySelectorAll(`img[src="${image}"]`)).toHaveLength(1);
  expect(view.container.querySelector(".brochure-brand-mark img")).toBeNull();
  expect(placedBrandLogo({ ...product, productArtworks: [{ ...logo, hidden: true }] })).toBeUndefined();
  expect(placedBrandLogo({ ...product, productArtworks: [{ ...logo, label: "WiFi logo" }] })).toBeUndefined();
  const next: Campaign = { id: "new", name: "New", products: [] };
  inheritUploadedBrandLogos(next, [previous]);
  expect(next.brandLogos).toEqual({ RAZER: image });
  view.rerender(<ProductBrandArtwork campaign={next} product={{ ...product, productArtworks: [] }} />);
  expect(view.container.querySelector(".brochure-brand-mark img")?.getAttribute("src")).toBe(image);
});
