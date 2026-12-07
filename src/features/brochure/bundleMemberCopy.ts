import type { Campaign, Product } from "../../domain/models";
import { visibleOptionalProductDetails } from "./optionalProductDetails";
import {
  catalogDetailFacts,
  detailCountLabel,
  detailPlainText,
  manuallyEditedDetail,
  normalizedDetail,
  savedDetailEntries,
} from "./detailFacts";
import { detailTypography, isScalarDetail } from "./detailTypography";
import { albanianBrochureText, brochureProductName } from "./brochureCopy";
import { worksheetDetailKeys } from "./worksheetDisplay";
import { isWarrantyDetail, productWarranty } from "./warranty";

// Each member keeps its own copy, even though all members share one offer price.
export function defaultBundleMemberText(member: Product, campaign?: Campaign): string {
  const savedDetails = savedDetailEntries(member);
  if (member.excelSource?.preserveWorksheet) {
    const facts = (savedDetails || [])
      .filter(([key, value]) => value.trim() && !isWarrantyDetail(key, value));
    const defaults = worksheetDetailKeys(member, facts);
    const details = facts.filter(([key]) => {
        const hidden = member.detailBlockPlacements?.[key]?.hidden;
        return hidden === undefined ? member.autoSpecsDisabled || defaults.has(key) : !hidden;
      })
      .map(([, value]) => value);
    const warranty = productWarranty(member);
    return [brochureProductName(member), ...details, ...(warranty ? [`${warranty.count} ${warranty.unit} GARANCION`] : [])].join("\n");
  }
  const facts = savedDetails
    ? visibleOptionalProductDetails(
        member,
        savedDetails,
      ).flatMap(([key, value]) => {
        if (!/[\p{L}\p{N}]/u.test(detailPlainText(value))) return [];
        if (manuallyEditedDetail(member, key, value)) return [value];
        const bare = isScalarDetail(value);
        const label = bare ? detailCountLabel(member, key, value) : key;
        if (bare && !label) return [];
        const detail = detailTypography(value, { label, imported: true });
        return [detail.kind === "number" && detail.label ? `${detail.label} ${detail.value}` : detail.value];
      })
    : catalogDetailFacts(member)
        .filter(
          ({ key, value }) =>
            !/garanc|warrant|ngjyr|colou?r/.test(normalizedDetail(key)) &&
            visibleOptionalProductDetails(member, [[key, value]]).length > 0,
        )
        .map(({ key, value }) =>
          /^(?:fuqia|power|kapaciteti|capacity)$/i.test(normalizedDetail(key))
            ? value
            : key
              ? `${key}: ${value}`
              : value,
        );
  const rows = [...new Set(facts.filter(Boolean))];
  const warranty = member.hideWarranty ? "" : detailPlainText(member.warranty);
  if (warranty && !rows.some((line) => /garanc|warrant/i.test(line)))
    rows.push(`${warranty} GARANCION`);
  return [detailPlainText(brochureProductName(member, false, campaign)), ...rows]
    .filter(Boolean)
    .map(albanianBrochureText)
    .join("\n");
}

export function bundleMemberText(offer: Product, member: Product, campaign?: Campaign): string {
  return (
    offer.bundleMemberDetails?.[member.code] ?? defaultBundleMemberText(member, campaign)
  );
}
