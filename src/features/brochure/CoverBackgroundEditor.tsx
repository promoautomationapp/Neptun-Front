import type {
  Artwork,
  Campaign,
  CampaignMutator,
  Settings,
} from "../../domain/models";
import { FileUpload } from "../../components/FileUpload";
import { Modal } from "../../components/Modal";
import { CoverPage } from "./Brochure";
import { Button } from "./Modals";
import { BannerImageFields } from "./PageBannerFields";
import { EditCoverBackgroundLayer } from "./PageArtwork";
import { LayerOpacityControl } from "./LayerOpacityControl";
import { useImagePicker } from "./ImagePickerProvider";
import { readBrochureImage } from "./brochureDraftImages";
import {
  coverBackgroundFrame,
  coverBackgroundLayer,
  updateCoverBackgroundLayer,
} from "./coverBackgroundLayer";
import { t } from "./i18n";
import "../../styles/layer-workspace.css";

export function CoverBackgroundEditor({
  campaign,
  settings,
  onUpdate,
  onClose,
}: {
  campaign: Campaign;
  settings?: Settings;
  onUpdate: (mutate: CampaignMutator) => void;
  onClose: () => void;
}) {
  const layer = coverBackgroundLayer(campaign);
  const chooseImage = useImagePicker();
  const update = (change: Partial<Artwork>) =>
    onUpdate((draft) => {
      updateCoverBackgroundLayer(draft, change);
    });
  const setImage = (image: string) => update({ image, hidden: false });
  const remove = () =>
    onUpdate((draft) => {
      if (draft.pageArtworks?.cover && layer) {
        draft.pageArtworks.cover = draft.pageArtworks.cover.filter(
          ({ id }) => id !== layer.id,
        );
      }
    });

  return (
    <Modal wide title={t("Cover background image")} onClose={onClose}>
      <div className="cs-layer-workspace cs-cover-background-workspace">
        <div className="cs-page-layers-controls">
          <div className="cs-page-layer-actions">
            <FileUpload
              accept="image/*"
              aria-label={t("Upload cover background image")}
              onChange={async (event) => {
                const file = event.currentTarget.files?.[0];
                if (!file) return;
                if (
                  !file.type.startsWith("image/") ||
                  file.size > 12 * 1024 * 1024
                ) {
                  throw Error(t("Choose an image under 12 MB."));
                }
                setImage(await readBrochureImage(file));
              }}
            >
              {t(layer ? "Replace image" : "Upload image")}
            </FileUpload>
            {chooseImage && (
              <Button
                onClick={() =>
                  chooseImage({
                    title: t("Cover background image"),
                    kind: "image",
                    source: layer?.image,
                    onSelect: setImage,
                  })
                }
              >
                {t("Choose image")}
              </Button>
            )}
          </div>
          {layer && (
            <>
              <BannerImageFields
                artwork={layer}
                onChange={update}
                coverBackground
              />
              <label>
                {t("Image fit")}
                <select
                  value={layer.imageFit ?? "cover"}
                  onChange={(event) =>
                    update({
                      imageFit:
                        event.target.value === "contain" ? "contain" : "cover",
                    })
                  }
                >
                  <option value="cover">{t("Fill the frame")}</option>
                  <option value="contain">{t("Fit entire image")}</option>
                </select>
              </label>
              <div className="cs-page-layer-coordinates">
                {(
                  [
                    ["x", "Left", "%"],
                    ["y", "Top", "%"],
                    ["width", "Width", "%", 3],
                    ["height", "Height", "%", 2],
                    ["rotation", "Rotation", "°"],
                  ] as const
                ).map(([key, label, unit, min]) => {
                  const value = layer[key] ?? coverBackgroundFrame[key];
                  return (
                    <label key={key}>
                      {t(label)} ({unit})
                      <input
                        key={value}
                        type="number"
                        min={min}
                        step="any"
                        defaultValue={Number(value.toFixed(2))}
                        onBlur={(event) => {
                          const next = event.currentTarget.valueAsNumber;
                          if (Number.isFinite(next)) {
                            const bounded =
                              min === undefined ? next : Math.max(min, next);
                            if (bounded !== Number(value.toFixed(2)))
                              update({ [key]: bounded });
                            event.currentTarget.value = String(bounded);
                          } else
                            event.currentTarget.value = String(
                              Number(value.toFixed(2)),
                            );
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.currentTarget.blur();
                        }}
                      />
                    </label>
                  );
                })}
              </div>
              <LayerOpacityControl
                label={t("Opacity")}
                value={layer.opacity ?? 1}
                onChange={(opacity) => update({ opacity })}
              />
              <div className="cs-page-layer-actions">
                <Button onClick={() => update(coverBackgroundFrame)}>
                  {t("Reset position and size")}
                </Button>
                <Button tone="danger" onClick={remove}>
                  {t("Remove image")}
                </Button>
              </div>
            </>
          )}
        </div>
        <aside className="cs-layer-preview" aria-label={t("Layer preview")}>
          {layer && (
            <p>
              {t("Drag the image to move it or use the corners to resize it.")}
            </p>
          )}
          <div className="cs-layer-preview-paper">
            <EditCoverBackgroundLayer.Provider value={update}>
              <CoverPage campaign={campaign} settings={settings} />
            </EditCoverBackgroundLayer.Provider>
          </div>
        </aside>
      </div>
      <div className="cs-modal-actions">
        <Button onClick={onClose}>{t("Done")}</Button>
      </div>
    </Modal>
  );
}
