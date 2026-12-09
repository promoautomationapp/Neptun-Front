import type { Campaign, Product } from "../../domain/models";

export const DEFAULT_PRODUCT_INSTALLMENTS = 12;

export function parseProductInstallmentCount(value: unknown) {
  const count =
    typeof value === "string" && value.trim()
      ? Number(value.trim().replace(",", "."))
      : value;
  return typeof count === "number" && Number.isSafeInteger(count) && count >= 1
    ? count
    : undefined;
}

export function productInstallmentCount(
  product: Pick<Product, "brochureInstallmentCount">,
  campaign: Pick<Campaign, "brochureWorkflowVersion" | "installments">,
) {
  return campaign.brochureWorkflowVersion === 1
    ? (parseProductInstallmentCount(product.brochureInstallmentCount) ??
        DEFAULT_PRODUCT_INSTALLMENTS)
    : normalizeLegacyInstallmentCount(campaign.installments);
}

export function commonProductInstallmentCount(
  members: ReadonlyArray<Pick<Product, "brochureInstallmentCount">>,
) {
  const counts = new Set(
    members.flatMap((member) => {
      const count = parseProductInstallmentCount(
        member.brochureInstallmentCount,
      );
      return count === undefined ? [] : [count];
    }),
  );
  return counts.size === 1
    ? counts.values().next().value!
    : DEFAULT_PRODUCT_INSTALLMENTS;
}

export function normalizeLegacyInstallmentCount(
  installments?: number | string,
) {
  return Math.min(
    60,
    Math.max(
      1,
      Number.parseInt(String(installments), 10) || DEFAULT_PRODUCT_INSTALLMENTS,
    ),
  );
}

export function productInstallmentAmount(
  product: Pick<Product, "sale" | "regular" | "bannerMonthly">,
  installments: number | string = DEFAULT_PRODUCT_INSTALLMENTS,
) {
  const count =
    parseProductInstallmentCount(installments) ?? DEFAULT_PRODUCT_INSTALLMENTS;
  const sale = Number(product.sale);
  const override = product.bannerMonthly;
  if (override && override.sale === sale && override.count === count &&
      Number.isFinite(override.amount) && override.amount > 0) return override.amount;
  const payable = sale > 0 ? sale : Number(product.regular) || 0;
  const cents = Math.round((payable + Number.EPSILON) * 100);
  return Math.round(cents / count) / 100;
}
