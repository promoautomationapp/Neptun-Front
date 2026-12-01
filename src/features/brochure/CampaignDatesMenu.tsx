import type { Artwork, Campaign, CampaignMutator } from "../../domain/models";
import { ActionMenu } from "./ActionMenu";
import { EditorIcon } from "./EditorIcon";
import { CAMPAIGN_DATE_LAYER, formatDates } from "./brochureDates";
import { useImagePicker } from "./ImagePickerProvider";
import { createPageBanner } from "./pageBanners";
import { materializeBlackCollectionPageArtworks } from "./blackFridayDesign";
import { t } from "./i18n";

export function CampaignDatesMenu({
  campaign,
  pageKey,
  pageKeys,
  onUpdate,
}: {
  campaign: Campaign;
  pageKey: string;
  pageKeys: string[];
  onUpdate: (mutate: CampaignMutator) => void;
}) {
  const chooseImage = useImagePicker();
  const current = campaign.pageArtworks?.[pageKey]?.filter(
    (layer) => layer.referenceSource === CAMPAIGN_DATE_LAYER,
  ) || [];
  const apply = (keys: string[], image?: string, copies?: Artwork[]) =>
    onUpdate((draft) => {
      const start = draft.startDate || draft.endDate;
      const end = draft.endDate || start;
      for (const key of keys) {
        materializeBlackCollectionPageArtworks(draft, key);
        const layers = ((draft.pageArtworks ??= {})[key] ??= []);
        const productPage = key.startsWith("product-");
        const defaults = {
              ...createPageBanner(image ? "image" : "text", draft, key, {
                id: crypto.randomUUID(),
                name: t("Campaign dates"),
                text: image
                  ? undefined
                  : start
                    ? formatDates(start, end, false, true)
                    : t("Campaign dates"),
                image,
              }),
              x: key === "cover" ? 3 : 60,
              y: key === "cover" ? 13 : 2.4,
              width: key === "cover" ? 24 : 37,
              height: image ? 6 : 3.6,
              fontSize: 2.4,
              padding: 0,
              imageFit: "contain" as const,
              textAlign: (key === "cover"
                ? "left"
                : "right") as Artwork["textAlign"],
              referenceSource: CAMPAIGN_DATE_LAYER,
              zIndex: image ? 12 : 13,
            };
        for (const source of copies || [defaults]) {
          const index = layers.findIndex(
            (layer) => layer.referenceSource === CAMPAIGN_DATE_LAYER && layer.type === source.type,
          );
          const layer = {
            ...structuredClone(source),
            id: layers[index]?.id || crypto.randomUUID(),
            hidden: false,
          };
          if (productPage) layer.layoutRole = "banner";
          else delete layer.layoutRole;
          if (index >= 0) layers[index] = layer;
          else layers.push(layer);
        }
      }
    });
  const pick = (keys: string[]) =>
    chooseImage?.({
      kind: "image",
      title: t("Campaign date image"),
      onSelect: (source) => apply(keys, source),
    });
  return (
    <ActionMenu
      label={
        <>
          <EditorIcon name="calendar" />
          {t("Campaign dates")}
        </>
      }
      triggerLabel={t("Campaign dates")}
      className="cs-canvas-banner-menu"
      portal
    >
      <button type="button" onClick={() => apply([pageKey])}>
        {t("Date text on this page")}
      </button>
      <button type="button" onClick={() => apply(pageKeys)}>
        {t("Date text on every page")}
      </button>
      <button type="button" onClick={() => pick([pageKey])}>
        {t("Date image on this page")}
      </button>
      <button type="button" onClick={() => pick(pageKeys)}>
        {t("Date image on every page")}
      </button>
      {current.length > 0 && (
        <button
          type="button"
          onClick={() =>
            apply(
              pageKeys.filter((key) => key !== pageKey),
              undefined,
              current,
            )
          }
        >
          {t("Apply these dates to every page")}
        </button>
      )}
    </ActionMenu>
  );
}
