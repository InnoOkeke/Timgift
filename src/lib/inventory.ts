import type { Prisma } from "@prisma/client";

export interface OrderStockItem {
    id?: number | string;
    quantity?: number | string;
}

/**
 * Deduct stock for IN_STOCK products in an order inside a Prisma transaction.
 * PRE_ORDER and deleted products are skipped, and stock never drops below 0.
 */
export async function deductOrderStock(
    tx: Prisma.TransactionClient,
    items: OrderStockItem[]
): Promise<void> {
    if (!Array.isArray(items) || items.length === 0) return;

    for (const item of items) {
        if (!item || item.id === undefined || item.id === null) continue;
        const productId = parseInt(String(item.id), 10);
        const qty = Math.max(0, parseInt(String(item.quantity ?? 0), 10) || 0);
        if (isNaN(productId) || qty <= 0) continue;

        const product = await tx.product.findUnique({
            where: { id: productId },
            select: { id: true, status: true, stockQuantity: true },
        });

        if (!product || product.status !== "IN_STOCK") continue;

        const nextStock = Math.max(0, product.stockQuantity - qty);
        await tx.product.update({
            where: { id: productId },
            data: { stockQuantity: nextStock },
        });
    }
}

/**
 * Restore stock for IN_STOCK products in a cancelled order inside a Prisma transaction.
 * PRE_ORDER and deleted products are skipped.
 */
export async function restoreOrderStock(
    tx: Prisma.TransactionClient,
    items: OrderStockItem[]
): Promise<void> {
    if (!Array.isArray(items) || items.length === 0) return;

    for (const item of items) {
        if (!item || item.id === undefined || item.id === null) continue;
        const productId = parseInt(String(item.id), 10);
        const qty = Math.max(0, parseInt(String(item.quantity ?? 0), 10) || 0);
        if (isNaN(productId) || qty <= 0) continue;

        const product = await tx.product.findUnique({
            where: { id: productId },
            select: { id: true, status: true, stockQuantity: true },
        });

        if (!product || product.status !== "IN_STOCK") continue;

        await tx.product.update({
            where: { id: productId },
            data: { stockQuantity: { increment: qty } },
        });
    }
}
