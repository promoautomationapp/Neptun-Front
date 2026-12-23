import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BrochurePageNavigator } from "../../src/features/brochure/BrochurePageNavigator";
import { setLanguage } from "../../src/features/brochure/i18n";
import type { Campaign } from "../../src/domain/models";

beforeEach(() => setLanguage("en"));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const campaign: Campaign = {
  id: "navigation",
  name: "Offers",
  includeStoresPage: false,
  products: [
    {
      code: "phone",
      name: "Phone",
      image: "/api/assets/phone.png",
      sale: 299,
      regular: 399,
    },
  ],
};
const pages = [{ index: 0, products: campaign.products }];
function fixture(selected = -1) {
  const select = vi.fn(),
    drop = vi.fn(),
    over = vi.fn();
  const view = render(
    <BrochurePageNavigator
      campaign={campaign}
      pages={pages}
      selected={selected}
      onSelect={select}
      draggingCode="phone"
      overPage={null}
      onOverPage={over}
      onDropPage={drop}
    />,
  );
  return { ...view, select, drop, over };
}
it("shows compact page images, a selected page, and an explicit excluded stores page", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 100, 70),
  );
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  const view = fixture();
  const nav = within(view.getByRole("navigation", { name: "Brochure pages" }));
  expect(
    nav.getByRole("button", { name: "Cover" }).getAttribute("aria-current"),
  ).toBe("page");
  await waitFor(() =>
    expect(
      nav
        .getByRole("button", { name: "Page 2" })
        .querySelector("img")
        ?.getAttribute("src"),
    ).toContain("/api/assets/phone.png"),
  );
  expect(
    nav.getByRole("button", { name: "Stores & details · Not included" }),
  ).toBeTruthy();
  expect(
    view
      .getByRole("button", { name: "Previous page" })
      .hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.click(view.getByRole("button", { name: "Next page" }));
  expect(view.select).toHaveBeenLastCalledWith(0);
});
it("supports keyboard navigation and product drops while keeping stores out of product drop targets", () => {
  const view = fixture(0);
  const nav = view.getByRole("navigation", { name: "Brochure pages" });
  fireEvent.keyDown(nav, { key: "Home" });
  expect(view.select).toHaveBeenLastCalledWith(-1);
  fireEvent.keyDown(nav, { key: "End" });
  expect(view.select).toHaveBeenLastCalledWith(1);
  const cover = within(nav).getByRole("button", { name: "Cover" });
  fireEvent.dragOver(cover);
  expect(view.over).toHaveBeenLastCalledWith(-1);
  fireEvent.drop(cover);
  expect(view.drop).toHaveBeenCalledWith(-1, expect.anything());
  view.drop.mockClear();
  fireEvent.drop(
    within(nav).getByRole("button", {
      name: "Stores & details · Not included",
    }),
  );
  expect(view.drop).not.toHaveBeenCalled();
});

it("serves the canvas first and admits only one visible thumbnail page at a time", async () => {
  const canvas = document.createElement("div");
  const photo = document.createElement("img");
  photo.src = "/api/assets/canvas";
  canvas.append(photo);
  const settle = (image: HTMLImageElement, event: "load" | "error") => {
    Object.defineProperty(image, "complete", {
      value: true,
      configurable: true,
    });
    fireEvent[event](image);
  };
  let firstVisible = 0;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      if (this.dataset.thumbnailPage !== undefined)
        return new DOMRect(
          (Number(this.dataset.thumbnailPage) - firstVisible) * 100,
          0,
          100,
          70,
        );
      return new DOMRect(0, 0, 200, 70);
    },
  );
  const pageRows = [0, 1, 2].map((index) => ({
    index,
    products: [
      {
        code: String(index),
        name: "Offer",
        image: "/api/assets/photo-" + index,
      },
    ],
  }));
  const view = render(
    <BrochurePageNavigator
      campaign={campaign}
      pages={pageRows}
      selected={0}
      canvasRef={{ current: canvas }}
      onSelect={vi.fn()}
      draggingCode={null}
      overPage={null}
      onOverPage={vi.fn()}
      onDropPage={vi.fn()}
    />,
  );
  const images = () => [
    ...view.container.querySelectorAll<HTMLImageElement>("img"),
  ];
  await new Promise(requestAnimationFrame);
  expect(images()).toHaveLength(0);
  settle(photo, "load");
  await waitFor(() =>
    expect(images().map((image) => image.getAttribute("src"))).toEqual([
      "/api/assets/photo-0",
    ]),
  );
  settle(images()[0]!, "error");
  await waitFor(() => expect(images()).toHaveLength(2));
  expect(images()[1]!.getAttribute("src")).toBe("/api/assets/photo-1");
  firstVisible = 2;
  fireEvent.scroll(view.getByRole("navigation"));
  await waitFor(() =>
    expect(images().map((image) => image.getAttribute("src"))).toEqual([
      "/api/assets/photo-2",
    ]),
  );
});

it("swaps product pages by two selections or drag and drop without triggering a product move", () => {
  const swap = vi.fn(), select = vi.fn(), drop = vi.fn();
  const pageRows = Array.from({length: 14}, (_, index) => ({index, products: []}));
  const view = render(<BrochurePageNavigator campaign={campaign} pages={pageRows} selected={6}
    draggingCode={null} overPage={null} onOverPage={vi.fn()} onDropPage={drop} onSelect={select} onSwapPages={swap}/>);
  const button = (name: string) => view.getByRole("button", {name});
  fireEvent.click(button("Swap pages"));
  expect(button("Cover")).toHaveProperty("disabled", true);
  fireEvent.click(button("Page 15"));
  fireEvent.click(button("Page 8"));
  expect(swap).toHaveBeenLastCalledWith(13, 6);
  fireEvent.click(button("Swap pages"));
  const dataTransfer = {effectAllowed: "", setData: vi.fn()};
  fireEvent.dragStart(button("Page 8"), {dataTransfer});
  fireEvent.dragOver(button("Page 15"), {dataTransfer});
  fireEvent.drop(button("Page 15"), {dataTransfer});
  expect(swap).toHaveBeenLastCalledWith(6, 13);
  expect(select).not.toHaveBeenCalled();
  expect(drop).not.toHaveBeenCalled();
  expect(button("Swap pages").getAttribute("aria-pressed")).toBe("false");
});
