import React, { useRef, type ReactNode } from "react";
import { isSavingsTarget } from "../brochure/InlinePriceEditor";
import { ProductNameDivider } from "../brochure/ProductNameDivider";

/** Names, codes and prices share the brochure's measured price divider. */
export function SocialOfferFrame({
  className = "",
  copy,
  price,
  savings,
  details,
  manualCopy = false,
  onEdit,
  onToggleSavings,
}: {
  className?: string;
  copy?: ReactNode;
  price?: ReactNode;
  savings?: ReactNode;
  details?: ReactNode;
  manualCopy?: boolean;
  onEdit?: () => void;
  onToggleSavings?: () => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  return (
    <div className={`social-offer ${className}`} onDoubleClick={onEdit}
      onDoubleClickCapture={onToggleSavings ? (event) => {
        if (!isSavingsTarget(event.target as Element)) return;
        event.preventDefault();
        event.stopPropagation();
        onToggleSavings();
      } : undefined}
    >
      <div className="social-product-bottom brochure-product-bottom" ref={row}>
        {copy}
        {price}
        {savings}
        {copy && price && <ProductNameDivider rowRef={row} alignName={!manualCopy} />}
      </div>
      {details}
    </div>
  );
}
