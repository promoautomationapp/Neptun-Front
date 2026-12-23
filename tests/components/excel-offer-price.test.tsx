import { brochurePage } from "../fixtures/brochure-page";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Campaign, Product } from "../../src/domain/models";
import { ProductPage, validOffer } from "../../src/features/brochure/Brochure";
import { analyzeBrochureRows, inferBrochureColumns } from "../../src/features/brochure/brochureImport";
import { excelRowProduct } from "../../src/features/brochure/excelProducts";
import { ProductBrandArtwork } from "../../src/features/brochure/ProductBrandArtwork";
import { brochureBrandName } from "../../src/features/brochure/brandLogos";

it("recognizes a single manufacturer named on an unmatched Excel row", () => {
  const excelSource = { row: 2, cells: {}, preserveWorksheet: true as const };
  expect(brochureBrandName({ excelSource, name: "TV LG OLED" })).toBe("LG");
  expect(brochureBrandName({ excelSource, name: "Case for Nintendo Switch" })).toBe("");
  expect(brochureBrandName({ excelSource, name: "Samsung + LG" })).toBe("");
  expect(brochureBrandName({ excelSource, name: "TV LG OLED", brochureBrandManual: true })).toBe("");
});

it("uses the matching SKU's catalog logo when the Excel brand is blank and respects an explicit different brand", () => {
  const catalog = { code: "42", name: "Monitor", brand: "Example", brandImageUrl: "/api/assets/catalog-logo" };
  const columns = { preserveWorksheet: true, brandCol: 1, headers: ["Code", "Brand"] };
  const campaign = { id: "logos", name: "Logos", products: [] };
  const renderLogo = (brand: string) => {
    const product = excelRowProduct(["42", brand], "42", catalog, columns, 2)!;
    const root = document.createElement("div");
    root.innerHTML = renderToStaticMarkup(<ProductBrandArtwork campaign={campaign} product={product} />);
    return root.querySelector("img");
  };
  expect(renderLogo("")?.getAttribute("src")).toBe(catalog.brandImageUrl);
  expect(renderLogo("")?.alt).toBe("Example");
  expect(renderLogo("Nintendo")?.getAttribute("src")).toBe("/brochure-presets/brands/nintendo.png");
});

it("renders the actual Excel offer and installment without inventing a regular price or savings", () => {
  const product: Product = {
    code: "99001",
    name: "Beko oven BBIE123",
    brand: "BEKO",
    regular: null,
    sale: 299,
    catalogMissing: true,
    source: "import",
    brochureDetails: ["72 L", "2400 W"],
  };
  const campaign: Campaign = {
    id: "excel",
    name: "Excel",
    products: [product],
    offerStyle: "current",
    theme: "blue",
  };
  expect(validOffer(product)).toBe(true);
  for (const editable of [false, true]) {
    const root = document.createElement("div");
    root.innerHTML = renderToStaticMarkup(
      <ProductPage
        campaign={campaign}
        page={brochurePage([product])}
        {...(editable ? { onEditImage: () => {} } : {})}
      />,
    );
    expect(root.querySelector(".brochure-price.missing")).toBeNull();
    expect(root.querySelector(".brochure-price")?.textContent).toContain("299");
    expect(
      root.querySelector(".brochure-price")?.getAttribute("aria-label") ||
        root.querySelector(".brochure-price svg")?.getAttribute("aria-label"),
    ).not.toContain("rregullt: 0");
    expect(root.querySelector(".brochure-red-reference-saving")).toBeNull();
    expect(root.textContent).toContain("72 L");
    const notice = root.querySelector(".missing-catalog-notice");
    if (editable) expect(notice).not.toBeNull();
    else expect(notice).toBeNull();
  }
});

it("renders future workbook copy verbatim with four details and an explicit warranty", () => {
  const headers = ["Code", "Description", "Technical Specifications for the leaflet", "Brochure Position", "Brands", "Vitet e Garancionit", "Retail Price Before Promo", "Promo Price", "Discount", "Zbritja Euro"];
  const columns = {
    ...inferBrochureColumns(headers),
    preserveWorksheet: true,
    codeCol: 0,
    priceCol: 7,
  };
  const catalog: Product[] = [{
    code: "84001", name: "Samsung Galaxy", brand: "LG", warranty: "5",
    brandLogo: "/brochure-presets/lg.png", specs: { "Vitet e garancionit": "5" },
  }];
  const detailText = "* Fuqia: 6 W * bluetooth v6.0 * iOS 27 * Ndryshim në zeri * pjesa shtesë";
  const [product] = analyzeBrochureRows([
    ["84001", "SAMSUNG A57 5G 8/128", detailText, "2.1", "Samsung", "2", "100", "80", "-19.2%", ""],
  ], columns, catalog).products;
  expect(product?.name).toBe("SAMSUNG A57 5G 8/128");
  expect(product?.brand).toBe("Samsung");
  expect(product?.brandLogo).toBeUndefined();
  expect(product?.excelSource?.catalogBrand).toBe("LG");
  expect(product?.brochureSavings).toEqual({ value: 20, type: "percentage", regular: 100, sale: 80 });
  const root = document.createElement("div");
  const p = product!;
  const campaign: Campaign = { id: "new", name: "New", products: [p], brochureWorkflowVersion: 1, uppercaseFirstFilledDetail: true, theme: "blue", offerStyle: "current" };
  root.innerHTML = renderToStaticMarkup(<ProductPage campaign={campaign} page={brochurePage([p])} />);
  expect(root.querySelector("[data-product-name]")?.textContent).toBe("SAMSUNG A57 5G 8/128");
  const details = Array.from(root.querySelectorAll(".brochure-specs .product-detail-block"));
  expect(details.slice(0, 4).map((detail) => detail.textContent)).toEqual(["Fuqia: 6 W", "bluetooth v6.0", "iOS 27", "Ndryshim në zeri"]);
  expect(details).toHaveLength(5);
  expect(root.textContent).toContain("20%");
});

it("leaves future worksheet gaps empty and chooses euro when both discount columns are filled", () => {
  const headers = ["Code", "Description", "Technical Specifications for the leaflet", "Brochure Position", "Brands", "Vitet e Garancionit", "Retail Price Before Promo", "Promo Price", "Discount", "Zbritja Euro"];
  const rows = [
    ["1", "Empty fields", "", "2.1", "", "", "100", "80", "", ""],
    ["2", "Both fields", "", "2.2", "TCL", "", "100", "80", "-5%", "18.75"],
  ];
  const columns = { ...inferBrochureColumns(headers), preserveWorksheet: true, codeCol: 0, priceCol: 7 };
  const products = analyzeBrochureRows(rows, columns, [{ code: "1", name: "Legacy", brand: "Samsung", warranty: "5", specs: { Warranty: "5" } }]).products;
  expect(products[0]).toMatchObject({ brand: "", warranty: "", brochureDetails: [] });
  expect(products[1]?.brochureSavings).toEqual({ value: 20, type: "amount", regular: 100, sale: 80 });
  const root = document.createElement("div");
  const campaign: Campaign = { id: "new", name: "New", products, brochureWorkflowVersion: 1, theme: "blue", offerStyle: "current" };
  root.innerHTML = renderToStaticMarkup(<ProductPage campaign={campaign} page={brochurePage(products)} />);
  expect(root.querySelector('[data-product-code="1"] .brochure-specs')?.getAttribute("data-empty-details")).toBe("true");
  expect(root.querySelector('[data-product-code="1"] [class*="saving"]')).toBeNull();
  expect(root.querySelector('[data-product-code="2"]')?.textContent).toContain("20€");
});
