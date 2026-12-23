import { resolvedSavingsMode } from "../../src/features/settings/savingsPolicy";
import {
  brochureSavingsOverride,
  worksheetSavings,
} from "../../src/features/brochure/excelProducts";
import { expect, it } from "vitest";
import { inferBrochureColumns } from "../../src/features/brochure/brochureImport";
import {
  savedWorksheetSavingsWarnings,
  worksheetSavingsWarnings,
} from "../../src/features/brochure/compareSavings";

const headers = [
  "Kodi",
  "Pershkrimi",
  "Cmim i rregullt",
  "Cmimi  happy",
  "Zbritja Euro",
  "Discount",
];
const columns = { ...inferBrochureColumns(headers), codeCol: 0, priceCol: 3 };

it("flags both Excel values and allows normal percentage rounding", () => {
  const warning = worksheetSavingsWarnings(
    [
      [
        "84066717",
        "TV OLED LG",
        "2,299.00 €",
        "1,599.00 €",
        "1,000.00 €",
        "-33.3%",
      ],
      ["84066695", "TV LED Fuego", "219€", "169€", "50€", "-22.8%"],
    ],
    columns,
    39,
  );
  expect(warning).toEqual([
    expect.objectContaining({
      type: "amount",
      row: 39,
      value: 1000,
      expected: 700,
    }),
    expect.objectContaining({
      type: "percentage",
      row: 39,
      value: 33.3,
      expected: 30.4,
    }),
  ]);
});

it("keeps a saved Excel mismatch visible after the displayed amount was corrected", () => {
  expect(
    savedWorksheetSavingsWarnings([
      {
        code: "84066717",
        name: "TV OLED LG",
        regular: 2299,
        sale: 1599,
        brochureSavings: {
          value: 700,
          type: "amount",
          regular: 2299,
          sale: 1599,
        },
        excelSource: {
          row: 12,
          cells: Object.fromEntries(
            headers.map((h, i) => [
              h,
              [
                "84066717",
                "TV OLED LG",
                "2,299.00 €",
                "1,599.00 €",
                "1,000.00 €",
                "30.4%",
              ][i]!,
            ]),
          ),
        },
      },
    ]),
  ).toEqual([
    expect.objectContaining({ type: "amount", value: 1000, expected: 700 }),
  ]);
});

it.each([
  ["Kurseni (discount)", "400€", "amount", 50],
  ["Zbritje", "-12%", "percentage", 23],
] as const)(
  "uses the Excel unit from %s and computes the badge from prices",
  (header, raw, type, value) => {
    const heads = [
      "Kodi",
      "Pershkrimi",
      "Cmim i rregullt",
      "Cmimi happy",
      header,
    ];
    const row = ["1", "TV", "219€", "169€", raw];
    const columns = {
      ...inferBrochureColumns(heads),
      preserveWorksheet: true,
      codeCol: 0,
      priceCol: 3,
    };
    const expected = { type, value, regular: 219, sale: 169 };
    expect(
      worksheetSavings(row, columns, "219", "169").brochureSavings,
    ).toEqual(expected);
    const old = {
      brochureSavings: { ...expected, value: type === "amount" ? 400 : 12 },
      excelSource: {
        row: 28,
        cells: Object.fromEntries(
          heads.map((key, index) => [key, row[index]!]),
        ),
      },
    };
    expect(brochureSavingsOverride(old)).toBeUndefined();
    expect(
      brochureSavingsOverride({ ...old, brochureSavingsManual: true }),
    ).toEqual(old.brochureSavings);
  },
);

it("gives a filled Kurseni cell priority even when its value cannot be used", () => {
  const workbook = ["84001", "TV", "219", "169", "#VALUE!", "12%"];
  expect(
    worksheetSavings(
      workbook,
      { ...columns, preserveWorksheet: true },
      219,
      169,
    ).brochureSavings,
  ).toMatchObject({
    type: "amount",
    value: 50,
  });
  expect(worksheetSavingsWarnings([workbook], columns, 2)).toContainEqual(
    expect.objectContaining({ type: "amount", value: "#VALUE!", expected: 50 }),
  );
  const product = {
    code: "84001",
    name: "TV",
    regular: 219,
    sale: 169,
    excelSource: {
      preserveWorksheet: true as const,
      row: 2,
      cells: Object.fromEntries(
        headers.map((key, index) => [key, workbook[index]!]),
      ),
    },
    brochureSavings: {
      type: "percentage" as const,
      value: 12,
      regular: 219,
      sale: 169,
    },
  };
  expect(resolvedSavingsMode(null, product)).toBe("amount");
  expect(
    resolvedSavingsMode(null, { ...product, savingMode: "percentage" }),
  ).toBe("percentage");
});
