import type { Campaign } from "../../domain/models";
import { BrochureFormatFrame } from "./BrochureFormatFrame";
import { PageArtwork, type PageArtworkProps } from "./PageArtwork";

export function BackCoverPage({
  campaign,
  onArtworkChange,
  onArtworkRemove,
}: {
  campaign: Campaign;
  onArtworkChange?: PageArtworkProps["onChange"];
  onArtworkRemove?: PageArtworkProps["onRemove"];
}) {
  return (
    <BrochureFormatFrame campaign={campaign} kind="back">
      <section className="brochure-page brochure-back-cover">
        <PageArtwork
          campaign={campaign}
          pageKey="back"
          onChange={onArtworkChange}
          onRemove={onArtworkRemove}
        />
      </section>
    </BrochureFormatFrame>
  );
}
