import type { Product } from "../../domain/models";

export function productInstallmentAmount(
  product: Pick<Product, "sale" | "regular">,
  installments: number | string = 12,
) {
  const count = Math.min(
    60,
    Math.max(1, Number.parseInt(String(installments), 10) || 12),
  );
  const sale = Number(product.sale);
  const payable = sale > 0 ? sale : Number(product.regular) || 0;
  const cents = Math.round((payable + Number.EPSILON) * 100);
  return Math.round(cents / count) / 100;
}
