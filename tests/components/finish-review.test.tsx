import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import type * as ApiClient from "../../src/api/client";
import { request } from "../../src/api/client";
import { ImportSales } from "../../src/features/brochure/Modals";
import { setLanguage } from "../../src/features/brochure/i18n";
import {
  analyzeBrochureRows,
  inferBrochureColumns,
} from "../../src/features/brochure/brochureImport";
import { catalogFinishReview } from "../../src/features/brochure/catalogFinishReview";
import { suggestFinishes } from "../../src/features/brochure/finishSuggestions";
import { productColors } from "../../src/features/brochure/colors";
import { brochureProductName } from "../../src/features/brochure/brochureCopy";
import { needsFinishDecision } from "../../src/features/brochure/finishReview";

vi.mock("../../src/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClient>()),
  request: vi.fn(),
}));
const api = vi.mocked(request);
afterEach(() => {
  cleanup();
  api.mockReset();
  setLanguage("sq");
  vi.unstubAllGlobals();
});

const headers = [
  "Code",
  "Description",
  "Brochure Position",
  "Brands",
  "Regular Price",
  "Sale Price",
  "Finish",
  "Pulla",
  "Specifikat",
];
const columns = {
  ...inferBrochureColumns(headers),
  codeCol: 0,
  priceCol: 5,
  preserveWorksheet: true,
};
const rows = (names: string[]) =>
  names.map((name, i) => [
    String(i + 101),
    name,
    "3.4",
    "Vista",
    "129",
    "99",
    "",
    "",
    "",
  ]);
const labels = ["BLACK", "SILVER", "MOONLIT PEARL", "OCEAN SPRAY"];
const names = labels.map((s) => "VISTA BUDS " + s + " ANC");
const reply = (finishes: string[]) =>
  finishes.map((finish, index) => ({
    index,
    finish,
    hex: ["#151516", "#cccccc", "#e7e3d2", "#b7e2e8"][index],
  }));
const ticket = (items: unknown) => ({
  status: "succeeded",
  result: { text: JSON.stringify({ items }) },
});
const propose = (items: unknown) => {
  api.mockResolvedValueOnce(ticket(items));
  return suggestFinishes(
    analyzeBrochureRows(rows(names), columns, []).finishReviews[0]!,
    new AbortController().signal,
  );
};

it("checks all original SKUs, including locally recognized colors, without sending prices or codes", async () => {
  const review = analyzeBrochureRows(rows(names), columns, [])
    .finishReviews[0]!;
  expect(review.caption).toBe("VISTA BUDS ANC");
  expect(review.items.map((i) => i.finish)).toEqual(labels);
  const decision = await propose(reply(labels));
  expect(decision?.suggested).toBe(true);
  const [path, , options] = api.mock.calls[0]!;
  expect(path).toBe("/api/ai/jobs");
  const body = options?.body as {
    operation: string;
    params: { text: string; instruction: string };
  };
  expect(body.operation).toBe("text_generate");
  expect(body.params.instruction.length).toBeLessThanOrEqual(1000);
  expect(JSON.parse(body.params.text)).toEqual({
    model: review.caption,
    rows: names.map((name, index) => ({ name, index, finish: labels[index] })),
  });
  const result = analyzeBrochureRows(rows(names), columns, [], 2, {
    [review.key]: decision!,
  });
  expect(result.products).toHaveLength(1);
  const p = result.products[0]!;
  expect(p).toMatchObject({ name: "VISTA BUDS ANC", sale: "99", regular: 129 });
  expect(p.bundleProducts).toBeUndefined();
  expect(p.brochureVariants?.map((v) => v.name)).toEqual(names);
  expect(productColors(p).map((c) => c.hex)).toEqual([
    "#25292e",
    "#c9ced1",
    "#e7e3d2",
    "#b7e2e8",
  ]);
});

it("handles a separate finish column and keeps one price", async () => {
  const sheet = rows(["VISTA KETTLE", "VISTA KETTLE"]);
  sheet[0]![6] = "Black";
  sheet[1]![6] = "Buttercream";
  const review = analyzeBrochureRows(sheet, columns, []).finishReviews[0]!;
  expect(review.caption).toBe("VISTA KETTLE");
  api.mockResolvedValueOnce(ticket(reply(["Black", "Buttercream"])));
  const decision = await suggestFinishes(review, new AbortController().signal);
  expect(needsFinishDecision(review, decision!)).toBe(false);
  const [offer] = analyzeBrochureRows(sheet, columns, [], 2, {
    [review.key]: decision!,
  }).products;
  expect(offer?.sale).toBe("99");
  expect(productColors(offer!).map((c) => c.name)).toEqual([
    "black",
    "buttercream",
  ]);
});

it("removes complete multi-word finishes including a shared suffix for catalog choices", async () => {
  const selected = ["PINE MIST", "CLOUD MIST"].map((finish, i) => ({
    name: "SPEAKER X7 " + finish,
    code: String(i),
    regular: 129,
    sale: 99,
  }));
  const review = catalogFinishReview(selected, {}).reviews[0]!;
  api.mockResolvedValueOnce(ticket(reply(["PINE MIST", "CLOUD MIST"])));
  const choice = await suggestFinishes(review, new AbortController().signal);
  const { products } = catalogFinishReview(selected, { [review.key]: choice! });
  expect(products).toHaveLength(1);
  expect(brochureProductName(products[0]!)).toBe("SPEAKER X7");
  expect(productColors(products[0]!)).toHaveLength(2);
  expect(
    catalogFinishReview(selected, { [review.key]: { mode: "set" } }).products,
  ).toEqual(selected);
});

it("does not ask AI to merge hardware, prices, conflicting specs or marked sets", async () => {
  for (const pair of [
    ["VISTA X7 APRICOT", "VISTA X8 INK"],
    ["VISTA X7 INK", "VISTA X7 PRO APRICOT"],
    ["VISTA X7 128GB INK", "VISTA X7 256GB APRICOT"],
  ]) {
    expect(analyzeBrochureRows(rows(pair), columns, []).finishReviews).toEqual(
      [],
    );
  }
  for (const [index, value] of [
    [5, "85"],
    [7, "Set"],
    [8, "* RAM: 8GB"],
  ] as const) {
    const sheet = rows(["VISTA X7 APRICOT", "VISTA X7 INK"]);
    sheet[1]![index] = value;
    if (index === 8) sheet[0]![8] = "* RAM: 16GB";
    for (const review of analyzeBrochureRows(sheet, columns, []).finishReviews)
      expect(
        await suggestFinishes(review, new AbortController().signal),
      ).toBeNull();
  }
  expect(api).not.toHaveBeenCalled();
});

it("keeps review open on missing, duplicate, invented, invalid or uncertain results", async () => {
  const valid = reply(labels);
  for (const items of [
    valid.slice(1),
    [valid[0], ...valid.slice(0, -1)],
    ...[
      { finish: "UNRELATED" },
      { hex: "bad" },
      { hex: null },
      { index: 8 },
    ].map((change) => [...valid.slice(0, 3), { ...valid[3], ...change }]),
  ]) {
    expect(await propose(items)).toBeNull();
  }
  api.mockRejectedValueOnce(new Error("offline"));
  const review = analyzeBrochureRows(rows(names), columns, [])
    .finishReviews[0]!;
  expect(
    await suggestFinishes(review, new AbortController().signal),
  ).toBeNull();
  expect(needsFinishDecision(review)).toBe(true);
  expect(needsFinishDecision(review, { mode: "colors" })).toBe(true);
  expect(needsFinishDecision(review, { mode: "set" })).toBe(false);
});

async function upload(onApply = vi.fn()) {
  setLanguage("en");
  const context = { ArrayBuffer, Uint8Array, XLSX: undefined };
  runInNewContext(readFileSync("public/vendor/xlsx.js", "utf8"), context);
  vi.stubGlobal("XLSX", context.XLSX);
  const csv = [headers, ...rows(names)].map((r) => r.join(",")).join("\n");
  const bytes = new TextEncoder().encode(csv);
  const buffer = new Uint8Array(new ArrayBuffer(bytes.length));
  buffer.set(bytes);
  const file = new File([buffer], "headphones.csv", { type: "text/csv" });
  Object.defineProperty(file, "arrayBuffer", {
    value: async () => buffer.buffer,
  });
  const view = render(
    <ImportSales
      catalog={names.map((name, i) => ({
        code: String(i + 101),
        name,
        regular: 129,
      }))}
      initialFile={file}
      preserveWorksheet
      onClose={vi.fn()}
      onApply={onApply}
    />,
  );
  await waitFor(() => expect(api).toHaveBeenCalled(), { timeout: 3000 });
  return view;
}

it("shows editable suggestions during a real spreadsheet import", async () => {
  api.mockResolvedValueOnce(ticket(reply(labels)));
  const apply = vi.fn();
  const view = await upload(apply);
  await view.findByText(/AI suggested/);
  expect(
    document.querySelectorAll(".cs-finish-review input[type=color]"),
  ).toHaveLength(4);
  expect(
    (view.getByRole("button", { name: /Add 1 product/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);
  expect(api).toHaveBeenCalledTimes(1);
  api.mockResolvedValueOnce({ items: [] });
  fireEvent.change(view.getByLabelText(names[2]!), {
    target: { value: "#aabbcc" },
  });
  fireEvent.click(view.getByRole("button", { name: /Add 1 product/ }));
  await waitFor(() => expect(apply).toHaveBeenCalledOnce());
  const [offer] = apply.mock.calls[0]![0];
  expect(offer.name).toBe("VISTA BUDS ANC");
  expect(productColors(offer)[2]!.hex).toBe("#aabbcc");
});

it("never overwrites an editor who chose a set while AI was checking", async () => {
  let resolve!: (v: unknown) => void;
  api.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const view = await upload();
  const set = view.getByRole("radio", {
    name: /Different products/,
  }) as HTMLInputElement;
  fireEvent.click(set);
  await act(async () => resolve(ticket(reply(labels))));
  expect(set.checked).toBe(true);
  expect(view.queryByText(/AI suggested/)).toBeNull();
});


it("removes a color in the picker while keeping its original variant SKU", async () => {
  api.mockResolvedValueOnce(ticket(reply(labels)));
  const apply = vi.fn();
  const view = await upload(apply);
  await view.findByText(/AI suggested/);
  fireEvent.click(view.getByText("Manage color circles"));
  fireEvent.click(view.getByRole("button", { name: "Remove color circle 3" }));
  api.mockResolvedValueOnce({ items: [] });
  fireEvent.click(view.getByRole("button", { name: /Add 1 product/ }));
  await waitFor(() => expect(apply).toHaveBeenCalledOnce());
  const [offer] = apply.mock.calls[0]![0];
  expect(productColors(offer).map(color => color.variantCode)).toEqual(["101", "102", "104"]);
  expect(offer.brochureVariants.map((variant: { code: string }) => variant.code)).toEqual(["101", "102", "103", "104"]);
});
