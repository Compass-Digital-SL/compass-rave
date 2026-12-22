import "server-only";
import type { CancelledBy, VendorOrderStatus } from "@/generated/prisma/enums";
import { syncCodPaymentStatus, type Tx } from "@/lib/finance/server";
import { stockToRestore } from "./rules";

/**
 * Cancels one shop part inside `tx` (the Order row must be locked): stock goes back, and once every part of
 * the order is cancelled so does the coupon use. False (nothing changed) if it is no longer in `from`.
 */
export async function cancelPart(
  tx: Tx,
  input: { vendorOrderId: string; orderId: string; from: VendorOrderStatus; by: CancelledBy; reason?: string; now: Date },
): Promise<boolean> {
  const { count } = await tx.vendorOrder.updateMany({
    where: { id: input.vendorOrderId, status: input.from },
    data: { status: "CANCELLED", cancelledAt: input.now, cancelledBy: input.by, cancelReason: input.reason ?? null },
  });
  if (count !== 1) return false;

  const items = await tx.orderItem.findMany({ where: { vendorOrderId: input.vendorOrderId }, select: { variantId: true, quantity: true } });
  // updateMany: a variant deleted meanwhile is skipped instead of failing the cancel.
  for (const [variantId, quantity] of [...stockToRestore(items)].sort(([a], [b]) => a.localeCompare(b))) {
    await tx.productVariant.updateMany({ where: { id: variantId }, data: { stock: { increment: quantity } } });
  }

  const open = await tx.vendorOrder.count({ where: { orderId: input.orderId, status: { not: "CANCELLED" } } });
  if (open === 0) {
    const order = await tx.order.findUnique({ where: { id: input.orderId }, select: { couponId: true } });
    if (order?.couponId) {
      await tx.coupon.updateMany({ where: { id: order.couponId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
    }
  }
  await syncCodPaymentStatus(tx, input.orderId);
  return true;
}
