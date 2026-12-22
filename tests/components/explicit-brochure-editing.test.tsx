import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Campaign, Product } from "../../src/domain/models";
import { ProductCard } from "../../src/features/brochure/Brochure";
import { CoverElement } from "../../src/features/brochure/CoverElement";
import { ExplicitBrochureEditing } from "../../src/features/brochure/explicitBrochureEditing";
import { setLanguage } from "../../src/features/brochure/i18n";
import { ProductDetailBlock } from "../../src/features/brochure/ProductDetailBlock";

const product: Product = {
  code: "TV",
  name: "Television",
  image: "/tv.png",
  regular: 600,
  sale: 400,
  savingMode: "amount",
};
const campaign: Campaign = {
  id: "test",
  name: "Offers",
  products: [product],
  brochureWorkflowVersion: 1,
};

beforeEach(() => setLanguage("en"));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setLanguage("sq");
});

it("uses the explicit detail action after a drag and its follow-up click", () => {
  vi.useFakeTimers();
  vi.stubGlobal("PointerEvent", MouseEvent);
  Object.defineProperty(Element.prototype, "setPointerCapture", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      return DOMRect.fromRect(this.classList.contains("product-detail-block")
        ? { x: 100, y: 100, width: 200, height: 50 }
        : { width: 1000, height: 600 });
    },
  );
  const change = vi.fn(), edit = vi.fn();
  const view = render(
    <ExplicitBrochureEditing.Provider value>
      <section className="brochure-page">
        <div>
          <ProductDetailBlock product={product} detailKey="memory" onChange={change} onEdit={edit}>
            128 GB
          </ProductDetailBlock>
        </div>
      </section>
    </ExplicitBrochureEditing.Provider>,
  );
  const detail = view.getByText("128 GB");
  fireEvent.pointerDown(detail, { button: 0, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(detail, { clientX: 80, clientY: 90 });
  fireEvent.pointerUp(detail, { clientX: 80, clientY: 90 });
  fireEvent.click(detail);
  fireEvent.click(detail);
  fireEvent.doubleClick(detail);
  act(() => vi.runAllTimers());
  expect(change).toHaveBeenCalledExactlyOnceWith("detailBlockPlacements", {
    memory: { x: -2, y: -1 },
  });
  expect(edit).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole("button", { name: /Edit this detail/ }));
  expect(edit).toHaveBeenCalledExactlyOnceWith("memory");
});

it("opens the offer and savings editors from their explicit buttons", () => {
  const editPrice = vi.fn(), editSavings = vi.fn(), change = vi.fn();
  const view = render(
    <ProductCard
      campaign={campaign}
      product={product}
      priceLogo=""
      installments={12}
      onProductChange={change}
      onEditPrice={editPrice}
      onEditSavings={editSavings}
    />,
  );
  fireEvent.click(view.container.querySelector(".brochure-price")!);
  const saving = view.container.querySelector(".brochure-saving,.red-reference-saving,.reference-saving-tab")!;
  fireEvent.click(saving);
  fireEvent.doubleClick(saving);
  expect(editPrice).not.toHaveBeenCalled();
  expect(editSavings).not.toHaveBeenCalled();
  expect(change).not.toHaveBeenCalled();
  expect(view.queryByRole("dialog")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Edit price here: Television" }));
  fireEvent.click(view.getByRole("button", { name: "Edit savings badge: Television" }));
  expect(editPrice).toHaveBeenCalledExactlyOnceWith(product);
  expect(editSavings).toHaveBeenCalledExactlyOnceWith(product);
});

it("uses the cover image management control after selecting the canvas image", () => {
  const manage = vi.fn();
  const view = render(
    <ExplicitBrochureEditing.Provider value>
      <CoverElement campaign={campaign} kind="campaign-photo" onChooseImage={manage}>
        <img src="/cover.png" alt="Cover photograph" />
      </CoverElement>
    </ExplicitBrochureEditing.Provider>,
  );
  const photo = view.getByAltText("Cover photograph");
  fireEvent.click(photo);
  fireEvent.doubleClick(photo);
  expect(manage).not.toHaveBeenCalled();
  fireEvent.click(view.getByRole("button", { name: "Manage image" }));
  expect(manage).toHaveBeenCalledOnce();
});

it("opens the savings editor from the product pencil menu", async () => {
  const editSavings = vi.fn();
  const view = render(
    <ProductCard
      campaign={campaign}
      product={product}
      priceLogo=""
      installments={12}
      onEditSavings={editSavings}
    />,
  );
  fireEvent.click(view.getByLabelText("Edit product: Television"));
  fireEvent.click(await view.findByRole("button", { name: /^Edit savings badge$/ }));
  expect(editSavings).toHaveBeenCalledExactlyOnceWith(product);
});
