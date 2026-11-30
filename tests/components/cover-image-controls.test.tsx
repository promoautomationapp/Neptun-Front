import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Campaign, CampaignMutator } from "../../src/domain/models";
import { ActionMenu } from "../../src/features/brochure/ActionMenu";
import {
  CoverImageControls,
  CoverImageEditor,
} from "../../src/features/brochure/CoverImageControls";
import {
  acceptLifestyle,
  generateLifestyle,
  lifestyleQuota,
} from "../../src/features/brochure/lifestyleImageApi";
import { setLanguage } from "../../src/features/brochure/i18n";

vi.mock("../../src/features/brochure/lifestyleImageApi", () => ({
  lifestyleQuota: vi.fn(async () => ({
    month: "2026-10",
    used: 0,
    limit: 20,
    attempts: 0,
    attemptLimit: 30,
  })),
  generateLifestyle: vi.fn(),
  acceptLifestyle: vi.fn(),
}));
afterEach(cleanup);

it("keeps the cover editor available after its menu closes and preserves existing image placement", async () => {
  setLanguage("en");
  const placement = {
    id: "cover-lifestyle",
    type: "image" as const,
    image: "/cover.png",
    x: 7,
    y: 12,
    width: 76,
    height: 38,
    rotation: 4,
    imageFit: "contain" as const,
  };
  const campaign = {
    id: "image-control",
    products: [],
    showCoverBand: true,
    coverImage: "/cover.png",
    pageArtworks: { cover: [placement] },
  } as unknown as Campaign;
  const update = vi.fn((mutate: CampaignMutator) => mutate(campaign));
  function Editor() {
    const [open, setOpen] = React.useState(false);
    return (
      <>
        <ActionMenu label="Images" portal>
          <CoverImageControls
            campaign={campaign}
            onOpen={() => setOpen(true)}
          />
        </ActionMenu>
        {open && (
          <CoverImageEditor
            campaign={campaign}
            onUpdate={update}
            onClose={() => setOpen(false)}
          />
        )}
      </>
    );
  }
  const view = render(<Editor />);
  const menu = view.container.querySelector("details")!;
  fireEvent.click(view.getByText("Images"));
  fireEvent.click(await view.findByRole("button", { name: "Cover image" }));
  await view.findByRole("dialog");
  expect(menu.open).toBe(false);
  expect(view.getByAltText("Full image preview").getAttribute("src")).toBe(
    "/cover.png",
  );
  fireEvent.click(view.getByRole("button", { name: "Use this image" }));
  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(campaign.pageArtworks?.cover).toHaveLength(1);
  expect(campaign.pageArtworks?.cover?.[0]).toMatchObject(placement);
  await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
});

it("applies the Monthly lifestyle image with fades using the featured product", async () => {
  setLanguage("en");
  vi.mocked(lifestyleQuota).mockClear();
  vi.mocked(generateLifestyle).mockResolvedValueOnce({
    image: "/lifestyle.png",
    resultId: "test-result",
  });
  const featured = { code: "tv", name: "Featured TV", brochurePage: 1 };
  const other = { code: "washer", name: "Washing machine", brochurePage: 1 };
  const draft: Campaign = {
    id: "monthly",
    name: "Monthly",
    brochureReferenceDesign: "drilonin-shtator",
    coverProductLayout: "hero",
    products: [featured, other],
  };
  const update = vi.fn((mutate: CampaignMutator) => mutate(draft));
  const view = render(
    <CoverImageEditor campaign={draft} onUpdate={update} onClose={vi.fn()} />,
  );
  expect(lifestyleQuota).not.toHaveBeenCalled();
  fireEvent.click(
    view.getByRole("button", { name: "Create / refine with AI" }),
  );
  fireEvent.change(view.getByLabelText("AI image direction"), {
    target: { value: "A bright family room" },
  });
  const generate = view.getByRole("button", {
    name: "Generate image",
  });
  await waitFor(() =>
    expect((generate as HTMLButtonElement).disabled).toBe(false),
  );
  fireEvent.click(generate);
  const fade = (await view.findByLabelText(
    "Fade photo into the cover",
  )) as HTMLInputElement;
  expect(fade.checked).toBe(true);
  expect(generateLifestyle).toHaveBeenCalledWith(
    expect.objectContaining({
      prompt: "A bright family room",
      orientation: "landscape",
      products: [featured],
    }),
  );
  fireEvent.click(view.getByRole("button", { name: "Use this image" }));
  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(acceptLifestyle).toHaveBeenCalledWith("test-result");
  expect(draft.pageArtworks?.cover?.[0]).toMatchObject({
    id: "drilonin-shtator-cover-photo",
    image: "/lifestyle.png",
    hidden: false,
    fade: "cover-photo",
    width: 100,
  });
  expect(draft.products).toEqual([featured, other]);
});
