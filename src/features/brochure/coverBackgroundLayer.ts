import type { Artwork, Campaign } from "../../domain/models";

export const COVER_BACKGROUND_LAYER_ID = "cover-background-photo";

export const coverBackgroundFrame = {
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  rotation: 0,
};

export function coverBackgroundLayer(campaign: Partial<Campaign>) {
  return campaign.pageArtworks?.cover?.find(
    (artwork) => artwork.id === COVER_BACKGROUND_LAYER_ID,
  );
}

export function updateCoverBackgroundLayer(
  campaign: Campaign,
  change: Partial<Artwork>,
) {
  const layer = coverBackgroundLayer(campaign);
  if (layer) {
    Object.assign(layer, change);
  } else if (change.image) {
    campaign.pageArtworks ??= {};
    campaign.pageArtworks.cover ??= [];
    campaign.pageArtworks.cover.push({
      id: COVER_BACKGROUND_LAYER_ID,
      type: "image",
      ...coverBackgroundFrame,
      ...change,
    });
  }
}
