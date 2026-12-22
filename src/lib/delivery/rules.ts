import { formatLkr } from "@/lib/subscriptions/rules";

/** Delivery fees (T-37): each shop sets a flat fee, optional per-district fees and a free-delivery threshold. */
export type DeliverySettings = {
  deliveryFeeCents: number | null;
  freeDeliveryOverCents: number | null;
  deliveryRates: { district: string; feeCents: number }[];
};

export type DeliveryQuote = {
  cents: number;
  /** The district isn't known yet and this shop's fee depends on it. */
  estimated: boolean;
};

/** Fee for one shop's part of a cart; null when the shop hasn't set its delivery fee. */
export function quoteDelivery(shop: DeliverySettings, subtotalCents: number, district: string | null): DeliveryQuote | null {
  if (shop.deliveryFeeCents === null) return null;
  if (shop.freeDeliveryOverCents !== null && subtotalCents >= shop.freeDeliveryOverCents) return { cents: 0, estimated: false };
  if (district === null) return { cents: shop.deliveryFeeCents, estimated: shop.deliveryRates.length > 0 };
  const rate = shop.deliveryRates.find((r) => r.district === district);
  return { cents: rate ? rate.feeCents : shop.deliveryFeeCents, estimated: false };
}

/** One line for the product page, before anything is in the cart. */
export function deliveryText(shop: Omit<DeliverySettings, "deliveryRates"> & { deliveryRates: { feeCents: number }[] }): string {
  if (shop.deliveryFeeCents === null) return "This shop hasn't set its delivery fee yet, so it can't take orders.";
  const fees = [shop.deliveryFeeCents, ...shop.deliveryRates.map((r) => r.feeCents)];
  const [min, max] = [Math.min(...fees), Math.max(...fees)];
  if (max === 0) return "Free delivery.";
  const fee = min === max ? `Delivery ${formatLkr(max)}` : `Delivery ${formatLkr(min)} – ${formatLkr(max)}, by district`;
  return shop.freeDeliveryOverCents === null ? `${fee}.` : `${fee}. Free from ${formatLkr(shop.freeDeliveryOverCents)}.`;
}
