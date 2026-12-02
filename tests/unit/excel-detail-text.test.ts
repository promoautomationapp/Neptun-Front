import { expect, it } from "vitest";
import { excelDetailsColumn, splitExcelDetails } from "../../src/features/brochure/excelDetailText";
import { manuallyEditedDetail, savedDetailEntries } from "../../src/features/brochure/detailFacts";
import { editDisplayedDetail } from "../../src/features/brochure/detailRows";
import type { Product } from "../../src/domain/models";

const sony = "* Bluetooth: v6.0\r\n* Koha e mbushjes: deri në 3 h* Koha e përdorimit: deri në 50 h";
const expected = ["Bluetooth: v6.0", "Koha e mbushjes: deri në 3 h", "Koha e përdorimit: deri në 50 h"];

it("reads the leaflet specification column and splits explicit rows, stars and comma lists", () => {
  expect(excelDetailsColumn(["Specifications", "Technical Specifications for the leaflet (With Bold & red main Specs)"])).toBe(1);
  expect(splitExcelDetails(sony)).toEqual(expected);
  expect(splitExcelDetails("Google TV, 4K Ultra HD, HDR10+")).toEqual(["Google TV", "4K Ultra HD", "HDR10+"]);
  expect(splitExcelDetails("1.43” AMOLED, 1,5 kg, HDMI (ARC, CEC)")).toEqual(["1.43” AMOLED", "1,5 kg", "HDMI (ARC, CEC)"]);
  expect(splitExcelDetails("* Bateria: 18 h përdorim normal, 32 h Low Power Mode\n* -25°C")).toEqual(["Bateria: 18 h përdorim normal, 32 h Low Power Mode", "-25°C"]);
});

it("recovers unedited source rows from a misplaced cell and preserves a subsequent literal edit", () => {
  const product: Product = {
    code: "84067777",
    name: "KUFJE SONY WHCH730N",
    excelSource: { row: 40, cells: { "Technical Specifications for the leaflet": "", "Column 19": sony } },
    brochureDetails: ["Zbritja Euro: 30.00 €"],
  };
  const rows = savedDetailEntries(product)!;
  expect(rows.map(([, text]) => text)).toEqual(expected);
  const wording = "Bluetooth: v6.0\n* Siç është shkruar";
  const next = { ...product, ...editDisplayedDetail(product, rows, 0, wording) };
  expect(savedDetailEntries(next)!.map(([, text]) => text)).toEqual([wording, ...expected.slice(1)]);
  expect(manuallyEditedDetail(next, "0", wording)).toBe(true);
  expect(manuallyEditedDetail(next, "1", expected[1]!)).toBe(false);
  expect(savedDetailEntries({ ...product, brochureDetails: [] })).toEqual([]);
});
