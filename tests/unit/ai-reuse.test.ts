import { describe, it, expect, vi } from "vitest";
import type { Campaign, Product } from "../../src/domain/models";
import * as client from "../../src/api/client";
import * as ai from "../../src/features/ai/ai.api";
import { startCampaignAiReview } from "../../src/features/ai/campaign-review";
import { applyAiProposals } from "../../src/features/brochure/AiReview";
import { needsImagePreparation } from "../../src/features/brochure/imageReview";
import {
  buildProofreadItems,
  dirtyProofreadItems,
  recordTextReview,
} from "../../src/features/brochure/reviewText";
import {
  brandLogoFor,
  rememberPreparedBrandLogo,
} from "../../src/features/brochure/brandLogos";
const product: Product = {
  code: "1",
  name: "Televizor Samsung",
  image: "/api/assets/prepared",
  aiOriginalImage: "/api/assets/original",
  aiCutoutValidated: true,
  aiCutoutValidationVersion: 1,
};
const campaign = (): Campaign => ({
  id: "review",
  name: "October",
  products: [structuredClone(product)],
  type: "Black Friday",
  tagline: "Oferta speciale",
  includeStoresPage: false,
});
const items = (draft: Campaign) =>
  buildProofreadItems(draft, new Set(["1"]), {
    cover: true,
    name: true,
    description: true,
    specs: true,
  }).items;

it("checks imported brochure details in text-only mode and preserves their saved order", async () => {
  const draft = campaign();
  const offer = draft.products[0]!;
  offer.brochureDetails = ["Enelarese", { key: "capacity", text: "Permasat 60 cm" }];
  offer.aiCutoutValidated = false;
  const status = vi.spyOn(client, "request").mockResolvedValue({ configured: true });
  const request = vi.spyOn(ai, "requestAi").mockResolvedValue({ changes: [] });
  try {
    const task = startCampaignAiReview(draft, "text");
    await task.promise;
    expect(request.mock.calls.map(([path]) => path)).toEqual(["ai-proofread"]);
    expect(task.getSnapshot().checkedText.map(({ text }) => text))
      .toEqual(expect.arrayContaining(["Enelarese", "Permasat 60 cm"]));

    const review = buildProofreadItems(draft, new Set([offer.code]), { specs: true });
    const entry = review.items.find(({ text }) => text === "Permasat 60 cm")!;
    const proposal = {
      ...review.metadata.get(entry.id)!,
      id: entry.id,
      type: "text" as const,
      original: entry.text,
      suggested: "Përmasat 60 cm",
      approved: true,
    };
    offer.brochureDetails.reverse();
    expect(applyAiProposals(draft, [proposal])).toBe(1);
    expect(offer.brochureDetails).toEqual([
      { key: "capacity", text: "Përmasat 60 cm" },
      "Enelarese",
    ]);
    expect(applyAiProposals(draft, [proposal])).toBe(0);
  } finally {
    request.mockRestore();
    status.mockRestore();
  }
});

describe("invisible persisted AI reuse", () => {
  it("keeps validated cutouts, including after serialization and a background change", () => {
    const restored = JSON.parse(JSON.stringify(product)) as Product;
    expect(
      needsImagePreparation(restored, { kind: "solid", color: "#112233" }),
    ).toBe(false);
    expect(
      needsImagePreparation(
        restored,
        { kind: "solid", color: "#ffffff" },
        { force: true },
      ),
    ).toBe(true);
  });
  it("only marks unchecked source images for preparation", () => {
    expect(
      needsImagePreparation({ ...product, aiOriginalImage: undefined }),
    ).toBe(true);
    expect(needsImagePreparation({ ...product, skipAiCutout: true })).toBe(
      false,
    );
  });
  it("does not treat an old generated file or a reviewed filename as verified background removal", () => {
    const unverified = {
      ...product,
      aiCutoutValidated: undefined,
      aiCutoutValidationVersion: undefined,
      aiReviewedImageSource: product.image,
    };
    expect(needsImagePreparation(unverified)).toBe(true);
    expect(
      needsImagePreparation({ ...unverified, aiCutoutValidated: true }),
    ).toBe(true);
  });
  it("reuses checked modern images after background, provider and display revision changes", () => {
    const checked = {
      ...product,
      aiPreparationRevision: 2,
      aiBackgroundSignature: "previous-background",
      aiCutoutProvider: "openai",
      aiAnnotationStyle: "external-tv-corner",
    };
    expect(
      needsImagePreparation(checked, { kind: "solid", color: "#ffffff" }),
    ).toBe(false);
    expect(needsImagePreparation(checked, undefined, { force: true })).toBe(
      true,
    );
  });
  it("persists checked text with no corrections and only rechecks changed fields", () => {
    const draft = campaign();
    recordTextReview(draft);
    const restored = JSON.parse(JSON.stringify(draft)) as Campaign;
    expect(dirtyProofreadItems(restored, items(restored))).toEqual([]);
    restored.products[0]!.name = "Changed product name";
    expect(
      dirtyProofreadItems(restored, items(restored)).map((item) => item.text),
    ).toEqual(["Changed product name"]);
    restored.products[0]!.name = product.name;
    expect(dirtyProofreadItems(restored, items(restored))).toEqual([]);
  });
  it("keeps declined suggestions and the original text in review history", () => {
    const draft = campaign();
    const field = items(draft).find((item) => item.text === product.name);
    if (!field) throw new Error("Field missing");
    recordTextReview(draft, [
      {
        type: "text",
        fieldKey: field.key,
        original: product.name,
        suggested: "Alternative wording",
      },
    ]);
    expect(dirtyProofreadItems(draft, items(draft))).toEqual([]);
    draft.products[0]!.name = "Alternative wording";
    expect(dirtyProofreadItems(draft, items(draft))).toEqual([]);
  });
  it("uses database asset URLs for a shared prepared brand", () => {
    const url = "/api/assets/00000000-0000-4000-8000-000000000001";
    rememberPreparedBrandLogo("Test Brand", url);
    expect(brandLogoFor({}, "TEST BRAND")).toBe(url);
  });
  it("text edited while AI is running is not recorded as checked", () => {
    const draft = campaign();
    const submitted = items(draft);
    draft.products[0]!.name = "New copy written while checking";
    recordTextReview(draft, [], submitted);
    expect(
      dirtyProofreadItems(draft, items(draft)).map((item) => item.text),
    ).toEqual(["New copy written while checking"]);
    expect(draft.aiReviewedTextSnapshot).toBeUndefined();
    draft.products[0]!.name = product.name;
    expect(dirtyProofreadItems(draft, items(draft))).toEqual([]);
  });
});
