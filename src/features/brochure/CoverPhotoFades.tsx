import type { ReactNode } from "react";
import "../../styles/cover-photo-fades.css";

export const COVER_PHOTO_FADE = "cover-photo";

export function CoverPhotoFades({ children }: { children: ReactNode }) {
  return (
    <div className="brochure-cover-photo-fades">
      {children}
      <span className="brochure-cover-photo-top-shade" aria-hidden="true" />
    </div>
  );
}
