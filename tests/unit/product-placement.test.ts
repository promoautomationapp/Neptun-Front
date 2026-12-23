import { expect, it } from "vitest";
import type { Campaign } from "../../src/domain/models";
import {
  coverProducts,
  materializeProductPages,
  splitPages,
  swapProductPages,
} from "../../src/features/brochure/campaignPages";
import {
  placeProductOnPage,
  removeCampaignProduct,
} from "../../src/features/brochure/productPlacement";
import { blackFridayFrames } from "../../src/features/brochure/blackFridayDesign";
import { nearestProductSlot } from "../../src/features/brochure/productGroupLayout";

it("removes one offer and leaves the remaining page in reading order", () => {
  const campaign: Campaign = {
    id: "removal",
    name: "Removal",
    products: [
      { code: "cover", name: "Cover", brochurePage: 1 },
      { code: "first", name: "First", brochurePage: 2 },
      { code: "remove", name: "Remove", brochurePage: 2 },
      { code: "last", name: "Last", brochurePage: 2 },
      { code: "next", name: "Next", brochurePage: 3 },
    ],
  };
  removeCampaignProduct(campaign, "remove");
  expect(splitPages(campaign).map(({ products }) => products.map(({ code }) => code)))
    .toEqual([["first", "last"], ["next"]]);
});

it("targets the gap between offers and leaves open page space available for free movement", () => {
  const cards = [
    { code: "left", box: { left: 0, right: 100, top: 120, bottom: 220, width: 100, height: 100 } as DOMRect },
    { code: "right", box: { left: 120, right: 220, top: 120, bottom: 220, width: 100, height: 100 } as DOMRect },
  ];
  expect(nearestProductSlot(cards, 109, 160)).toEqual({ card: cards[0], after: true });
  expect(nearestProductSlot(cards, 114, 160)).toEqual({ card: cards[1], after: false });
  expect(nearestProductSlot(cards, 114, 270)).toBeUndefined();
});

it.each([3, 6])(
  "adds another cover product alongside all %i existing offers at either end",
  (count) => {
    const covers = Array.from(
      { length: count },
      (_, index) => `cover-${index}`,
    );
    for (const position of ["start", "end"]) {
      const campaign: Campaign = {
        id: "cover-placement",
        name: "Cover placement",
        showCoverBand: true,
        products: [...covers, "new", "interior"].map((code) => ({
          code,
          name: code,
        })),
        coverProductCodes: covers,
      };
      expect(placeProductOnPage(campaign, "new", -1, covers, position)).toBe(
        true,
      );
      expect(campaign.coverProductCodes).toEqual(
        position === "start" ? ["new", ...covers] : [...covers, "new"],
      );
      expect(coverProducts(campaign).map((product) => product.code)).toEqual(
        position === "start" ? ["new", ...covers] : [...covers, "new"],
      );
      expect(
        splitPages(campaign).flatMap((page) =>
          page.products.map((product) => product.code),
        ),
      ).toEqual(["interior"]);
    }
  },
);

it("keeps explicit cover selection order while ignoring duplicates and missing codes", () => {
  const campaign: Campaign = {
    id: "cover-order",
    name: "Cover order",
    products: ["one", "two", "three"].map((code) => ({ code, name: code })),
    coverProductCodes: ["two", "one", "two", "missing"],
  };
  expect(coverProducts(campaign).map((product) => product.code)).toEqual([
    "two",
    "one",
  ]);
});

it("preserves selected cover order through materialization and refresh without moving interior slots", () => {
  const campaign: Campaign = {
    id: "cover-materialization-order",
    name: "Cover materialization order",
    autoProductLayout: true,
    layout: "grid4",
    products: ["one", "interior-1", "two", "interior-2", "three"].map(
      (code) => ({ code, name: code }),
    ),
    coverProductCodes: ["three", "one", "two"],
  };
  materializeProductPages(campaign);
  expect(campaign.products.map((product) => product.code)).toEqual([
    "three",
    "interior-1",
    "one",
    "interior-2",
    "two",
  ]);
  const refreshed = JSON.parse(JSON.stringify(campaign)) as Campaign;
  expect(coverProducts(refreshed).map((product) => product.code)).toEqual([
    "three",
    "one",
    "two",
  ]);
  expect(
    splitPages(refreshed).flatMap((page) =>
      page.products.map((product) => product.code),
    ),
  ).toEqual(["interior-1", "interior-2"]);
});

it("swaps pages 8 and 15 with their artwork, saved placements and review anchors across reload", () => {
  const campaign: Campaign = {
    id: "swap", name: "Offers", products: Array.from({ length: 16 }, (_, i) => ({
      code: String(i + 1), name: "Offer " + (i + 1), brochurePage: i + 1, brochureOrder: 1,
    })),
    pages: {6: {title: "First", backgroundImage: "/first"}, 13: {title: "Second", layout: "grid4"}},
    pageArtworks: {"product-6": [{id: "a", x: 1, y: 2, width: 10}]},
    pageAppearances: {"product-13": {textColor: "#fff"}},
    campaignAssets: {"product-6-neptun": {hidden: true}, "product-60-neptun": {image: "/other"}},
    reviewComments: [{id: "comment", pageIndex: 7, text: "Keep this photo"}],
    brochureElementOffsets: {'["page","product-6","logo"]': {x: 4, y: 3}},
    brochureElementRotations: {'["product","8","name"]': 45, '["page","product-13","header"]': 10},
  };
  const before = structuredClone(campaign);
  expect(swapProductPages(campaign, -1, 6)).toBe(false);
  expect(campaign).toEqual(before);
  expect(swapProductPages(campaign, 13, 6)).toBe(true);
  const refreshed: Campaign = JSON.parse(JSON.stringify(campaign));
  const ids = (c: Campaign) => splitPages(c).map(page => page.products.map(p => p.code));
  const expected = ids(before);
  [expected[6], expected[13]] = [expected[13]!, expected[6]!];
  expect(ids(refreshed)).toEqual(expected);
  expect(refreshed.pages?.[13]).toEqual(before.pages?.[6]);
  expect(refreshed.pageArtworks?.["product-13"]).toEqual(before.pageArtworks?.["product-6"]);
  expect(refreshed.pageAppearances?.["product-6"]).toEqual({textColor: "#fff"});
  expect(refreshed.campaignAssets).toEqual({"product-13-neptun": {hidden: true}, "product-60-neptun": {image: "/other"}});
  expect(refreshed.brochureElementOffsets).toEqual({'["page","product-13","logo"]': {x: 4, y: 3}});
  expect(refreshed.brochureElementRotations).toEqual({'["product","8","name"]': 45, '["page","product-6","header"]': 10});
  expect(refreshed.reviewComments).toEqual(before.reviewComments);
  expect(refreshed.reviewPagePlacements).toEqual({comment: 14});
});

it("keeps an implicitly assigned cover in order and an empty swapped page at the end", () => {
  const campaign: Campaign = {id: "legacy", name: "Offers", layout: "duo4", products:
    ["a","b","c","d","e","f","g","h","i"].map(code => ({code, name: code})),
    coverProductCodes: ["b","a"], pages: {2: {keepEmpty: true}}};
  const ids = (c: Campaign) => splitPages(c).map(p => p.products.map(v => v.code));
  const original = ids(campaign);
  expect(original.at(-1)).toEqual([]);
  const last = original.length - 1;
  expect(swapProductPages(campaign, 0, last)).toBe(true);
  expect(coverProducts(campaign).map(p => p.code)).toEqual(["b","a"]);
  expect(ids(campaign)).toEqual([[], ...original.slice(1,-1), original[0]]);
  expect(swapProductPages(campaign, last, 0)).toBe(true);
  expect(ids(campaign)).toEqual(original);
});

it("keeps preset-specific frame geometry on the original page contents after a swap", () => {
  const campaign: Campaign = {id: "preset", name: "Preset", brochurePresetId: "neptun-black-friday",
    products: Array.from({length: 12}, (_, i) => ({code: String(i), name: String(i), brochurePage: i < 6 ? 2 : 3}))};
  const firstPage = splitPages(campaign)[0]!;
  const frames = blackFridayFrames(2, firstPage.products, campaign, firstPage.layout);
  swapProductPages(campaign, 0, 1);
  const moved = splitPages(campaign)[1]!;
  expect(campaign.pages?.[1]?.templatePageIndex).toBe(0);
  expect(blackFridayFrames(3, moved.products, campaign, moved.layout)).toEqual(frames);
});
