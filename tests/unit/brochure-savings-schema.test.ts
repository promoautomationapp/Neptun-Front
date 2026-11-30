import { expect, it } from "vitest";
import { campaignSchema } from "../../src/domain/schemas";

it("preserves the printed source savings figure and validates its price sentinels", () => {
  const product = {
    code: "one",
    name: "Offer",
    brochureSavings: {
      value: 38,
      type: "percentage",
      regular: 79.99,
      sale: 49.99,
    },
    savingsBadge: {
      image: "/api/assets/7bb669e9-25f4-4ea1-9af9-d220259c2806",
      textColor: "#ffffff",
    },
  };
  const document = { id: "savings", name: "BF", products: [product] };
  const saved = campaignSchema.parse(document).products[0]!;
  expect(saved.brochureSavings).toEqual(product.brochureSavings);
  expect(saved.savingsBadge).toEqual(product.savingsBadge);
  for (const bad of [
    { value: -1 },
    { type: "percent" },
    { regular: 0 },
    { sale: Infinity },
  ])
    expect(
      campaignSchema.safeParse({
        ...document,
        products: [
          {
            ...product,
            brochureSavings: { ...product.brochureSavings, ...bad },
          },
        ],
      }).success,
    ).toBe(false);
});
