import { describe, expect, it } from "vitest";
import type { Campaign, Product } from "../../src/domain/models";
import { campaignSchema } from "../../src/domain/schemas";
import {
  DEFAULT_BROCHURE_PRESET_ID,
  resolveSettings,
  workspaceSettingsSchema,
} from "../../src/features/settings/settings.schema";
import {
  applyBrochurePreset,
  availableBrochurePresets,
  brochureDesignSnapshot,
  brochurePresetFromSettings,
  builtInBrochurePresets,
  applyPresetToSettings,
} from "../../src/features/brochure/brochurePresets";
import { BLACK_FRIDAY_ID } from "../../src/features/brochure/blackFridayDesign";
import { resolvedSavingsMode } from "../../src/features/settings/savingsPolicy";
import {
  driloninDesign,
  driloninPaymentArtwork,
  driloninProductArtworks,
  setDriloninValidity,
  withoutInheritedMonthlyDates,
} from "../../src/features/brochure/driloninPresets";
import {
  coverProducts,
  packMonthlyTvPage,
  splitPages,
} from "../../src/features/brochure/campaignPages";
import { brochurePageCount } from "../../src/features/brochure/storesSelection";
import { cardSize, layoutCapacity } from "../../src/features/brochure/brochureLayout";
import { coverProductPlacement } from "../../src/features/brochure/coverElements";

describe("independent brochure preset snapshots", () => {
  it("fits three Online cover offers in one row below the artwork", () => {
    const campaign: Campaign = { id: "online", name: "Online", products: [] };
    const online = availableBrochurePresets(resolveSettings(null)).find(
      ({ name }) => name === "Broshura Online",
    )!;
    applyBrochurePreset(campaign, online);
    const frames = [0, 1, 2].map((index) => coverProductPlacement(campaign, index, 3));
    expect(new Set(frames.map(({ y }) => y))).toEqual(new Set([61.926]));
    expect(frames[0]!.x + frames[0]!.width).toBeLessThan(frames[1]!.x);
    expect(frames[1]!.x + frames[1]!.width).toBeLessThan(frames[2]!.x);
    expect(frames[2]!.x + frames[2]!.width).toBeLessThan(98);
    const layer = campaign.pageArtworks?.cover?.find(({ id }) => id === "drilonin-eday-payment")!;
    expect(driloninPaymentArtwork(layer).textRuns?.filter(({ fontWeight }) => fontWeight === 900).map(({ text }) => text)).toEqual([
      "kufizuar.",
      "12 këste me 0% interes",
    ]);
  });
  it("omits automatic interior dates on new and existing monthly brochures", () => {
    const campaign: Campaign = {
      id: "dates",
      name: "Monthly",
      products: [],
      startDate: "2026-11-30",
      endDate: "2026-12-02",
    };
    const monthly = availableBrochurePresets(resolveSettings(null)).find(
      ({ name }) => name === "Broshura mujore",
    )!;
    applyBrochurePreset(campaign, monthly);
    expect(campaign.pageArtworks?.["product-0"]).toEqual([]);
    campaign.pageArtworks = structuredClone(driloninDesign(campaign)!.pageArtworks);
    setDriloninValidity(campaign);
    expect(driloninProductArtworks(campaign, "product-0", false)).toEqual([]);
    const date = campaign.pageArtworks["product-0"]![0]!;
    date.color = "#ff0000";
    expect(driloninProductArtworks(campaign, "product-0", false)).toEqual([date]);
  });

  it("filters retired seasonal artwork from a saved cover and its product pages", () => {
    const leaf = {
      type: "image" as const,
      image: "/brochure-presets/drilonin/shtator/autumn-badge.webp",
      x: 5, y: 2, width: 12, height: 6,
    };
    const date = {
      type: "text" as const,
      text: "10 nëntor", x: 5, y: 2, width: 12, height: 6,
    };
    const customImage = {
      ...leaf, id: "manual-image", image: "/api/assets/custom.png",
      referenceSource: "campaign-date-layer",
    };
    const customText = { ...date, id: "manual-text", referenceSource: "campaign-date-layer" };
    const saved: Campaign = {
      id: "monthly-dates",
      name: "Monthly",
      products: [],
      brochureReferenceDesign: "drilonin-shtator",
      pageArtworks: {
        cover: [
          { ...leaf, id: "drilonin-shtator-badge" },
          { ...date, id: "drilonin-shtator-date" },
          customImage, customText,
        ],
        "product-0": [
          { ...leaf, id: "drilonin-shtator-inside-badge-0" },
          { ...date, id: "drilonin-shtator-inside-date-0", rotation: -11 },
          customImage, customText,
        ],
      },
    };
    expect(withoutInheritedMonthlyDates(saved).pageArtworks).toEqual({
      cover: [customImage, customText],
      "product-0": [customImage, customText],
    });
    expect(saved.pageArtworks?.cover).toHaveLength(4);
  });

  it("packs the two opening monthly TV groups into a 3–2–3 page and retains worksheet positions", () => {
    const tvs: Product[] = Array.from({ length: 8 }, (_, index) => {
      const page = index < 4 ? 2 : 3;
      const order = (index % 4) + 1;
      return {
        code: `tv-${index}`,
        name: `TV LED ${index < 4 ? 55 : 65}ABC`,
        brochurePage: page,
        brochureOrder: order,
        excelSource: {
          row: index + 12,
          cells: { "Brochure Position": `${page}.${order}` },
        },
      };
    });
    const campaign: Campaign = {
      id: "monthly-tv-layout",
      name: "Monthly",
      products: [
        { code: "cover-tv", name: "TV LED 55XYZ", brochurePage: 1 },
        { code: "cover-phone", name: "Phone", brochurePage: 1 },
        ...tvs,
        { code: "soundbar", name: "Soundbar", brochurePage: 4 },
      ],
    };
    const preset = availableBrochurePresets(resolveSettings(null)).find(
      (item) => item.name === "Broshura mujore",
    )!;
    applyBrochurePreset(campaign, preset);
    expect(splitPages(campaign).slice(0, 2).map((page) => page.layout)).toEqual([
      "duo4",
      "duo4",
    ]);
    const original = campaign.products;
    campaign.products = packMonthlyTvPage(campaign, original);
    expect(coverProducts(campaign).map((offer) => offer.code)).toEqual([
      "cover-tv",
      "cover-phone",
    ]);
    const pages = splitPages(campaign);
    expect(pages[0]?.layout).toBe("tv8");
    expect(pages[0]?.products.map((offer) => offer.code)).toEqual(
      tvs.map((offer) => offer.code),
    );
    expect(pages[0]?.products.map((offer, index) => cardSize(offer, "tv8", index).width)).toEqual(
      [2, 2, 2, 3, 3, 2, 2, 2],
    );
    expect(pages[0]?.products[4]).toMatchObject({
      brochurePage: 2,
      brochureOrder: 5,
      excelSource: { cells: { "Brochure Position": "3.1" } },
    });
    expect(pages[1]?.products.map((offer) => offer.code)).toEqual(["soundbar"]);
    expect(packMonthlyTvPage(campaign, campaign.products)).toBe(campaign.products);
    expect(packMonthlyTvPage({ ...campaign, pages: { 1: { layout: "duo4" } } }, original)).toBe(original);
  });

  it("retains the Black Friday source design for saved brochures and excludes it from new choices", () => {
    const settings = resolveSettings(null);
    const preset = builtInBrochurePresets.find(
      (item) => item.id === BLACK_FRIDAY_ID,
    )!;
    expect(settings.defaultBrochurePresetId).toBe(DEFAULT_BROCHURE_PRESET_ID);
    settings.brochurePresets = [
      { id: BLACK_FRIDAY_ID, name: "Saved November design", design: {} },
    ];
    settings.defaultBrochurePresetId = BLACK_FRIDAY_ID;
    const choices = availableBrochurePresets(settings);
    expect(choices[0]?.id).toBe(DEFAULT_BROCHURE_PRESET_ID);
    expect(choices.some(({ id }) => id === BLACK_FRIDAY_ID)).toBe(false);
    expect(preset.builtin).toBe(true);
    expect(preset.design).toMatchObject({
      brochureFormat: "neptun1080x1350",
      autoProductLayout: false,
      offerStyle: "current",
      showCoverLogo: false,
      showCoverBand: false,
      showInteriorFooter: false,
      showFooterPageNumber: false,
      pageDecorationDefaults: {
        showHeader: false,
        showOnlineLogo: false,
        showFooterLogo: false,
        showFooterLine: false,
      },
    });
    expect(preset.design.pageArtworks?.cover?.length).toBeGreaterThan(0);
    const campaign: Campaign = {
      id: "bf",
      name: "My campaign",
      products: [{ code: "840", name: "My product" }],
    };
    const products = campaign.products;
    applyBrochurePreset(campaign, preset);
    expect(campaign.brochurePresetId).toBe(BLACK_FRIDAY_ID);
    expect(campaign.products).toBe(products);
    expect(campaign.pageArtworks).toEqual(preset.design.pageArtworks);
  });
  it("keeps collection rows independent of inherited workspace pair defaults and retains marked manual choices", () => {
    const settings = resolveSettings(null);
    settings.brochure.coverProductLayout = "pair";
    settings.brochurePresets = [
      {
        id: "neptun-gradient-all",
        name: "Saved collection",
        design: { coverProductLayout: "pair" },
      },
    ];
    for (const id of ["neptun-current", "neptun-gradient-all"]) {
      const preset = availableBrochurePresets(settings).find(
        (item) => item.id === id,
      )!;
      expect(preset.design.coverProductLayout).toBe("hero");
    }
    settings.brochurePresets[0]!.design.coverProductLayoutManual = true;
    expect(
      availableBrochurePresets(settings).find(
        (item) => item.id === "neptun-gradient-all",
      )!.design,
    ).toMatchObject({
      coverProductLayout: "pair",
      coverProductLayoutManual: true,
    });
    const snapshot = brochureDesignSnapshot({
      coverProductLayout: "pair",
      coverProductLayoutManual: true,
    });
    expect(snapshot.coverProductLayoutManual).toBe(true);
    expect(workspaceSettingsSchema.safeParse(settings).success).toBe(true);
  });

  it("releases previous automatic cover frames on a design change and preserves custom frames", () => {
    const campaign: Campaign = {
      id: "cover-layout-change",
      name: "Saved cover",
      coverProductLayout: "pair",
      products: [
        { code: "one", name: "First offer", brochurePage: 1 },
        { code: "two", name: "Second offer", brochurePage: 1 },
        { code: "three", name: "Third offer", brochurePage: 1 },
      ],
    };
    const custom = { x: 6, y: 65, width: 38, height: 23 };
    campaign.coverElementPlacements = {
      "product-one": coverProductPlacement(campaign, 0, 3),
      "product-two": custom,
      "product-three": {
        ...coverProductPlacement(campaign, 2, 3),
        hidden: true,
      },
      logo: { x: 30, y: 2, width: 40 },
    };
    applyBrochurePreset(
      campaign,
      availableBrochurePresets(resolveSettings(null)).find(
        ({ id }) => id === "neptun-current",
      )!,
    );
    expect(campaign.coverProductLayout).toBe("hero");
    expect(campaign.coverElementPlacements?.["product-one"]).toBeUndefined();
    expect(campaign.coverElementPlacements?.["product-two"]).toEqual(custom);
    expect(campaign.coverElementPlacements?.["product-three"]?.hidden).toBe(
      true,
    );
    expect(campaign.coverElementPlacements?.logo).toEqual({
      x: 30,
      y: 2,
      width: 40,
    });
  });

  it("starts with the monthly default and provides the PDF design with an empty cover photograph", () => {
    const settings = resolveSettings(null);
    const presets = availableBrochurePresets(settings);
    expect(settings.defaultBrochurePresetId).toBe(DEFAULT_BROCHURE_PRESET_ID);
    expect(presets.find((preset) => preset.id === "neptun-october")!.name).toBe(
      "UUU · Brand Edition",
    );
    expect(presets.map((preset) => preset.id)).toEqual([
      "neptun-broshuramujore-shtator",
      "neptun-broshura-online",
      "neptun-broshura-bg-gusht",
      "neptun-current",
      "neptun-uuu-gray",
      "neptun-gradient-all",
      "neptun-online",
      "neptun-october",
      "neptun-black-collection",
    ]);
    expect(
      presets.find(({ id }) => id === "neptun-current")!.design,
    ).toMatchObject({
      layout: "feature3",
      offerStyle: "current",
      showCoverBand: false,
    });
    expect(
      presets.find((preset) => preset.id === "neptun-october")!.design,
    ).toMatchObject({
      brochureVisualStyle: "october",
      layout: "duo4",
      autoProductLayout: true,
      productBackgroundColor: "#1b4075",
      offerStyle: "card",
      showCoverBand: true,
      showFooterPageNumber: true,
      coverImage: "",
      coverBrandTagline: "Jeto më mirë, çdo ditë.",
      coverLogoSource: "/brochure-presets/october/neptun-cover.svg",
      coverBackgroundImage: "",
      pricePalette: { blue: "#003870", blueBand: "#e6e8e8" },
    });
  });
  it("starts the blue reference with automatic detail placement and the standard price-based savings rule independent of other defaults", () => {
    const settings = resolveSettings(null);
    settings.productDesign.details.placement = "bottom";
    settings.savingMode = "percentage";
    settings.categoryPathSavingModes.TV = "percentage";
    const design = availableBrochurePresets(settings).find(
      (preset) => preset.id === "neptun-october",
    )!.design;
    expect(design).toMatchObject({
      savingMode: "amount",
      automaticSavings: {
        enabled: true,
        amountThreshold: 30,
        basis: "offer-price",
      },
      categoryPathSavingModes: {},
      categorySavingModes: {},
      productDesign: {
        details: { placement: "automatic", fill: "outline" },
        typography: { font: "SkolaSans" },
      },
      brandAssets: {
        bestbuy: "/brochure-presets/october/bestbuy.png",
        qudal: "/brochure-presets/october/qudal.png",
        service: "/brochure-presets/october/service.svg",
      },
    });
  });
  it("applies the below €30 rule in every ready design without replacing explicit preset or product choices", () => {
    const settings = resolveSettings(null);
    const presets = availableBrochurePresets(settings);
    for (const preset of presets) {
      const campaign: Campaign = { id: preset.id, name: "Offer", products: [] };
      applyBrochurePreset(campaign, preset);
      expect(
        resolvedSavingsMode(campaign, { regular: 40, sale: 29.99 }),
        preset.id,
      ).toBe("percentage");
      expect(
        resolvedSavingsMode(campaign, { regular: 40, sale: 30 }),
        preset.id,
      ).toBe("amount");
      expect(
        resolvedSavingsMode(campaign, {
          name: "Vacuum cleaner",
          regular: 40,
          sale: 29.99,
        }),
        preset.id,
      ).toBe("amount");
      expect(
        resolvedSavingsMode(campaign, {
          regular: 40,
          sale: 19.99,
          savingMode: "amount",
        }),
        preset.id,
      ).toBe("amount");
    }
    settings.brochurePresets = [
      {
        id: "neptun-october",
        name: "Team rule",
        design: { automaticSavings: { enabled: false, amountThreshold: 12 } },
      },
    ];
    expect(
      availableBrochurePresets(settings).find(
        (preset) => preset.id === "neptun-october",
      )!.design.automaticSavings,
    ).toEqual({
      enabled: false,
      amountThreshold: 12,
    });
  });
  it("applies design only and never overwrites content, review data or saved page changes", () => {
    const campaign: Campaign = {
      id: "keep-id",
      name: "Keep name",
      products: [{ code: "sku", name: "My product" }],
      startDate: "2026-11-01",
      reviewComments: [{ text: "Keep review" }],
      pages: { 0: { headerText: "My header", showFooterLine: false } },
    };
    const oldProducts = campaign.products;
    applyBrochurePreset(
      campaign,
      availableBrochurePresets(resolveSettings(null)).find(
        (preset) => preset.id === "neptun-october",
      )!,
    );
    expect(campaign).toMatchObject({
      id: "keep-id",
      name: "Keep name",
      startDate: "2026-11-01",
      reviewComments: [{ text: "Keep review" }],
      pages: { 0: { headerText: "My header", showFooterLine: false } },
      brochurePresetId: "neptun-october",
    });
    expect(campaign.products).toBe(oldProducts);
    expect(
      brochureDesignSnapshot({ ...campaign, version: 12 }),
    ).not.toHaveProperty("products");
    expect(brochureDesignSnapshot(campaign)).not.toHaveProperty(
      "reviewComments",
    );
  });
  it("supports built-in overrides and custom copies without consulting future settings", () => {
    const settings = resolveSettings(null);
    settings.brochurePresets = [
      {
        id: "neptun-october",
        name: "Blue edited",
        design: { productBackgroundColor: "#ddeeff" },
      },
      {
        id: "custom-a",
        name: "Team design",
        design: {
          brochureVisualStyle: "october",
          offerStyle: "card",
          productBackgroundColor: "#ccddee",
        },
      },
    ];
    const campaign: Campaign = { id: "saved", name: "Saved", products: [] };
    applyBrochurePreset(
      campaign,
      availableBrochurePresets(settings).find(
        (item) => item.id === "custom-a",
      )!,
    );
    settings.brochurePresets[1]!.design.productBackgroundColor = "#ffffff";
    expect(campaign.productBackgroundColor).toBe("#ccddee");
    expect(campaign.brochureVisualStyle).toBe("october");
    expect(
      availableBrochurePresets(settings).find(
        (preset) => preset.id === "neptun-october",
      )!.name,
    ).toBe("Blue edited");
    expect(
      availableBrochurePresets(settings).find(
        (preset) => preset.id === "neptun-october",
      )!.design.productBackgroundColor,
    ).toBe("#ddeeff");
  });
  it("validates design content and decorations while migrating the old price choices", () => {
    expect(resolveSettings({ offerStyle: "minimal" }).offerStyle).toBe(
      "current",
    );
    expect(resolveSettings({ offerStyle: "compact" }).offerStyle).toBe("card");
    expect(
      workspaceSettingsSchema.safeParse({
        brochurePresets: [
          { id: "custom-a", name: "Bad", design: { products: [] } },
        ],
      }).success,
    ).toBe(false);
    expect(
      workspaceSettingsSchema.safeParse({
        brochurePresets: [
          {
            id: "custom-a",
            name: "Bad",
            design: { productBackgroundColor: "red;display:none" },
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      workspaceSettingsSchema.safeParse({ defaultBrochurePresetId: "missing" })
        .success,
    ).toBe(false);
    expect(
      workspaceSettingsSchema.safeParse({
        brochure: {
          coverLogoSource: "/brochure-presets/october/neptun-cover.png",
        },
      }).success,
    ).toBe(true);
    expect(
      campaignSchema.safeParse({
        id: "c",
        name: "x",
        products: [],
        pages: {
          0: {
            headerText: "TELEVIZORË",
            footerNumber: "4",
            showHeader: false,
            footerLineColor: "#003870",
          },
        },
      }).success,
    ).toBe(true);
    expect(
      campaignSchema.safeParse({
        id: "c",
        name: "x",
        products: [],
        pages: { 0: { footerLineColor: "url(unsafe)" } },
      }).success,
    ).toBe(false);
  });
});

it("captures minimal independent stores and rejects recursive workspace data in a design", () => {
  const settings = resolveSettings(null);
  settings.stores = [
    {
      id: "own",
      name: "Own store",
      city: "City",
      address: "Street",
      phone: "100",
      visible: true,
    },
  ];
  const design = brochurePresetFromSettings(
    settings,
    "custom-stores",
    "Store design",
  );
  settings.brochurePresets.push(
    design as (typeof settings.brochurePresets)[number],
  );
  const captured = brochurePresetFromSettings(
    settings,
    "custom-second",
    "Second design",
  );
  expect(captured.design.storesSnapshot).toEqual(design.design.storesSnapshot);
  expect(Object.keys(captured.design.storesSnapshot!).sort()).toEqual([
    "contact",
    "stores",
  ]);
  expect(workspaceSettingsSchema.safeParse(settings).success).toBe(true);
  expect(
    workspaceSettingsSchema.safeParse({
      ...settings,
      brochurePresets: [
        {
          ...design,
          design: {
            ...design.design,
            storesSnapshot: {
              ...design.design.storesSnapshot,
              brochurePresets: settings.brochurePresets,
            },
          },
        },
      ],
    }).success,
  ).toBe(false);
  const target = resolveSettings(null);
  const originalStores = structuredClone(target.stores);
  applyPresetToSettings(target, design, { includeStores: false });
  expect(target.stores).toEqual(originalStores);
  applyPresetToSettings(target, design);
  expect(target.stores).toEqual(settings.stores);
  target.stores[0]!.name = "Changed copy";
  expect(design.design.storesSnapshot?.stores[0]?.name).toBe("Own store");
});

describe("Drilonin brochure presets", () => {
  it("starts Monthly with editable cover content and no seasonal artwork", () => {
    const monthly = availableBrochurePresets(resolveSettings(null)).find(
      ({ id }) => id === DEFAULT_BROCHURE_PRESET_ID,
    )!;
    const layers = monthly.design.pageArtworks?.cover || [];
    expect(
      layers.find(({ id }) => id === "drilonin-shtator-cover-photo"),
    ).toMatchObject({ hidden: true });
    expect(
      layers.find(({ id }) => id === "drilonin-shtator-cover-photo")?.image,
    ).toBeUndefined();
    expect(
      layers.find(({ id }) => id === "drilonin-shtator-headline"),
    ).toMatchObject({
      text: "",
      fontFamily: "Cera Pro",
      fontStyle: "italic",
      color: "#ffffff",
    });
    const pageArtworks = Object.values(monthly.design.pageArtworks || {}).flat();
    expect(pageArtworks).not.toContainEqual(
      expect.objectContaining({ image: expect.stringContaining("/autumn-") }),
    );
  });

  it("keeps archived product photography hidden until a team member chooses to use it", () => {
    const presets = availableBrochurePresets(resolveSettings(null));
    const archivePhotos = [
      "drilonin-gusht-cover-photo",
      "drilonin-gusht-back-photo",
    ];
    const artworks = presets
      .slice(0, 3)
      .flatMap(({ design }) => Object.values(design.pageArtworks || {}).flat());
    for (const id of archivePhotos)
      expect(artworks.find((item) => item.id === id)).toMatchObject({
        hidden: true,
        image: expect.any(String),
      });
  });

  it("keeps promotional banners optional and honors an enabled banner from an older draft", () => {
    const presets = availableBrochurePresets(resolveSettings(null)).slice(0, 3);
    const allLayers = presets.flatMap(({ design }) =>
      Object.values(design.pageArtworks ?? {}).flat(),
    );
    expect(allLayers.map(({ id }) => id)).not.toContain(
      "drilonin-shtator-electrolux-message",
    );
    expect(allLayers.some(({ layoutRole }) => layoutRole === "banner")).toBe(false);
    const design = presets.find(({ name }) => name === "Broshura mujore")!.design;
    const reference = driloninDesign(design)!;
    const legacy = {
      ...design,
      pageArtworks: structuredClone(reference.pageArtworks),
    };
    expect(driloninProductArtworks(legacy, "product-4", false)).toEqual([]);
    const banner = legacy.pageArtworks["product-4"]!.find(
      ({ id }) => id === "drilonin-shtator-electrolux",
    )!;
    banner.hidden = false;
    expect(driloninProductArtworks(legacy, "product-4", false)).toEqual([banner]);
    expect(reference.pages[4]?.top).toBeLessThan(12);
    expect(reference.pages.some(({ layout }) => layout === "banner10")).toBe(false);
  });

  it.each([
    ["Broshura Online", "neptun1080x1350", "card", 2, 7, true, false],
    ["Broshura mujore", "neptun1080x1350", "current", 3, 11, true, false],
    ["Broshura BG", "neptun1080x1350", "card", 2, 31, true, true],
  ] as const)(
    "renders and saves %s with its reference page plan",
    (name, format, style, coverCount, total, stores, back) => {
      const settings = resolveSettings(null);
      const preset = availableBrochurePresets(settings).find(
        (item) => item.name === name,
      )!;
      const source = driloninDesign(preset.design)!;
      const products = [
        ...Array.from({ length: coverCount }, () => 1),
        ...source.pages.flatMap(({ layout }, index) =>
          Array.from({ length: layoutCapacity(layout) }, () => index + 2),
        ),
      ].map((brochurePage, index) => ({
        code: String(index),
        name:
          source.pages[brochurePage - 2]?.layout === "tv8"
            ? `TV LED Sample ${index}`
            : `Sample ${index}`,
        brochurePage,
        regular: 349.99,
        sale: 279.99,
      }));
      const campaign: Campaign = {
        id: "reference-campaign",
        name: "Reference campaign",
        startDate: "2026-12-03",
        endDate: "2026-12-05",
        products: structuredClone(products),
      };
      applyBrochurePreset(campaign, preset);

      expect(campaign).toMatchObject({
        brochureFormat: format,
        offerStyle: style,
        includeStoresPage: stores,
        includeBackCover: back,
      });
      expect(campaign.products).toEqual(products);
      expect(coverProducts(campaign)).toHaveLength(coverCount);
      const pages = splitPages(campaign);
      expect(pages.map((page) => page.layout)).toEqual(
        source.pages.map(({ layout }) => layout),
      );
      expect(brochurePageCount(campaign, pages.length)).toBe(total);
      expect(
        campaign.pageArtworks?.cover?.some((layer) =>
          layer.text?.includes("3 – 5 dhjetor"),
        ),
      ).toBe(name !== "Broshura mujore");
      expect(
        campaignSchema.parse(JSON.parse(JSON.stringify(campaign))).pageArtworks,
      ).toEqual(campaign.pageArtworks);
      expect(
        workspaceSettingsSchema.parse({
          ...settings,
          defaultBrochurePresetId: preset.id,
        }).defaultBrochurePresetId,
      ).toBe(preset.id);
      expect(
        workspaceSettingsSchema.parse({
          ...settings,
          brochurePresets: [preset],
        }).brochurePresets[0]!.design,
      ).toEqual(preset.design);
    },
  );
});
