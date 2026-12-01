import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Campaign, Product } from "../../src/domain/models";
import { ProductPriceEditor } from "../../src/features/brochure/ProductPriceEditor";
import { setLanguage } from "../../src/features/brochure/i18n";
import * as images from "../../src/features/brochure/utils";

const product: Product = {
  code: "TV-1",
  name: "Beko television",
  brand: "Beko",
  regular: 399,
  sale: 299,
};
const campaign: Campaign = {
  id: "prices",
  name: "Offers",
  products: [product],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  setLanguage("sq");
});

function openEditor(item: Product, offerStyle = "current") {
  const save = vi.fn();
  const close = vi.fn();
  const view = render(
    <ProductPriceEditor
      product={item}
      campaign={{ ...campaign, offerStyle }}
      onSave={save}
      onClose={close}
    />,
  );
  return { view, save, close };
}

it("hides and restores a badge without losing its position, size, other regions or price settings", () => {
  setLanguage("en");
  const positioned: Product = {
    ...product,
    savingMode: "percentage",
    brochureContentPlacement: {
      saving: { x: 3, y: -2, width: 18, scale: 1.2 },
      price: { x: -1, y: 2, width: 40 },
    },
  };
  const original = structuredClone(positioned);
  const hidden = openEditor(positioned);
  const checkbox = hidden.view.getByRole("checkbox", {
    name: "Show savings badge",
  }) as HTMLInputElement;
  expect(checkbox.checked).toBe(true);
  fireEvent.click(checkbox);
  fireEvent.click(hidden.view.getByRole("button", { name: "Save price" }));
  expect(hidden.close).toHaveBeenCalledOnce();
  const changes = hidden.save.mock.calls[0]![0] as Partial<Product>;
  expect(changes).toMatchObject({
    regular: 399,
    sale: 299,
    savingMode: "percentage",
    brochureContentPlacement: {
      saving: { x: 3, y: -2, width: 18, scale: 1.2, hidden: true },
      price: { x: -1, y: 2, width: 40 },
    },
  });
  expect(positioned).toEqual(original);
  hidden.view.unmount();

  const restored = openEditor({ ...positioned, ...changes });
  const restoreCheckbox = restored.view.getByRole("checkbox", {
    name: "Show savings badge",
  }) as HTMLInputElement;
  expect(restoreCheckbox.checked).toBe(false);
  fireEvent.click(restoreCheckbox);
  fireEvent.click(restored.view.getByRole("button", { name: "Save price" }));
  expect(restored.save.mock.calls[0]![0].brochureContentPlacement).toEqual(
    original.brochureContentPlacement,
  );
});

it("restores the automatic badge layout from a hidden-only placement in Albanian", () => {
  setLanguage("sq");
  const hidden = openEditor({
    ...product,
    brochureContentPlacement: { saving: { hidden: true } },
  });
  const checkbox = hidden.view.getByRole("checkbox", {
    name: "Shfaq shenjën e kursimit",
  }) as HTMLInputElement;
  expect(checkbox.checked).toBe(false);
  fireEvent.click(checkbox);
  fireEvent.click(hidden.view.getByRole("button", { name: "Ruaj çmimin" }));
  expect(
    hidden.save.mock.calls[0]![0].brochureContentPlacement,
  ).toBeUndefined();
});

it("saves and resets badge colors while preserving its manual position and visibility", () => {
  setLanguage("en");
  const positioned: Product = {
    ...product,
    brochureContentPlacement: {
      saving: { x: 3, y: -2, width: 18, hidden: true },
    },
  };
  const editor = openEditor(positioned);
  fireEvent.click(
    editor.view.getByRole("button", { name: /^Badge background color:/ }),
  );
  fireEvent.change(
    editor.view.getByLabelText("Badge background color hex code"),
    {
      target: { value: "#00aa55" },
    },
  );
  fireEvent.click(
    editor.view.getByRole("button", { name: /^Badge text color:/ }),
  );
  fireEvent.change(editor.view.getByLabelText("Badge text color hex code"), {
    target: { value: "#112233" },
  });
  expect(
    editor.view.container
      .querySelector(".savings-circle-artwork path")
      ?.getAttribute("fill"),
  ).toBe("#00aa55");
  expect(
    editor.view.container
      .querySelector(".savings-circle-artwork g")
      ?.getAttribute("fill"),
  ).toBe("#112233");
  fireEvent.click(editor.view.getByRole("button", { name: "Save price" }));
  const changes = editor.save.mock.calls[0]![0];
  expect(changes.savingsBadge).toEqual({
    backgroundColor: "#00aa55",
    textColor: "#112233",
  });
  expect(editor.save.mock.calls[0]![1]).toBe(false);
  expect(changes.brochureContentPlacement.saving).toEqual(
    positioned.brochureContentPlacement!.saving,
  );
  editor.view.unmount();
  const reset = openEditor({ ...positioned, ...changes });
  fireEvent.click(
    reset.view.getByRole("button", { name: "Use design colors" }),
  );
  fireEvent.click(reset.view.getByRole("button", { name: "Save price" }));
  expect(reset.save.mock.calls[0]![0].savingsBadge).toBeUndefined();
  expect(reset.save.mock.calls[0]![0].brochureContentPlacement.saving).toEqual(
    positioned.brochureContentPlacement!.saving,
  );
});

it.each(["current", "card"])(
  "uploads and removes custom artwork while preserving the savings and colors for %s offers",
  async (offerStyle) => {
    setLanguage("en");
    const image = "/api/assets/7bb669e9-25f4-4ea1-9af9-d220259c2806";
    vi.spyOn(images, "readImage").mockResolvedValue(image);
    const item = {
      ...product,
      savingsBadge: { backgroundColor: "#ffee77", textColor: "#112233" },
    };
    const editor = openEditor(item, offerStyle);
    const file = new File(["image"], "badge.png", { type: "image/png" });
    fireEvent.change(editor.view.getByLabelText("Upload badge image"), {
      target: { files: [file] },
    });
    const preview = editor.view.getByLabelText("Savings badge preview");
    await waitFor(() =>
      expect(preview.querySelector("image")?.getAttribute("href")).toBe(image),
    );
    expect(preview.querySelector("path")).toBeNull();
    expect(preview.textContent).toContain("100€");
    fireEvent.change(
      editor.view.getByRole("spinbutton", { name: "Savings badge size (%)" }),
      { target: { value: "145" } },
    );
    expect(preview.querySelector("svg")?.style.scale).toBe("1.45");
    fireEvent.click(
      editor.view.getByRole("checkbox", {
        name: "Apply savings badge appearance to all offers in this brochure",
      }),
    );
    fireEvent.click(editor.view.getByRole("button", { name: "Save price" }));
    const changes = editor.save.mock.calls[0]![0];
    expect(editor.save.mock.calls[0]![1]).toBe(true);
    expect(changes).toMatchObject({
      regular: product.regular,
      sale: product.sale,
      savingsBadge: { ...item.savingsBadge, image, sizePercent: 145 },
    });
    editor.view.unmount();
    const reopened = openEditor({ ...item, ...changes }, offerStyle);
    fireEvent.click(
      reopened.view.getByRole("button", { name: "Restore badge shape" }),
    );
    expect(
      reopened.view
        .getByLabelText("Savings badge preview")
        .querySelector("image"),
    ).toBeNull();
    fireEvent.click(reopened.view.getByRole("button", { name: "Save price" }));
    expect(reopened.save.mock.calls[0]![0].savingsBadge).toEqual({
      ...item.savingsBadge,
      sizePercent: 145,
    });
    fireEvent.click(
      reopened.view.getByRole("button", { name: "Use design colors" }),
    );
    fireEvent.click(reopened.view.getByRole("button", { name: "Save price" }));
    expect(reopened.save.mock.calls[1]![0].savingsBadge).toEqual({
      sizePercent: 145,
    });
  },
);
