import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { requireAdminSession } from "@/lib/auth";
import { deductOrderStock, restoreOrderStock } from "@/lib/inventory";

// GET /api/orders - Fetch all orders (admin only)
export async function GET() {
    const authError = await requireAdminSession();
    if (authError) return authError;

    try {
        const orders = await prisma.order.findMany({
            orderBy: { createdAt: 'desc' }
        });

        const formattedOrders = orders.map(o => ({
            ...o,
            items: o.items ? JSON.parse(o.items) : []
        }));

        return NextResponse.json(formattedOrders);
    } catch (error) {
        console.error("API GET Orders Error:", error);
        return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
    }
}

// POST /api/orders - This endpoint is no longer used directly.
// Orders are now created via /api/payment/initialize after Paystack verification.
// Kept for backward compatibility but returns 410 Gone.
export async function POST() {
    return NextResponse.json({ error: "Use /api/payment/initialize to place orders." }, { status: 410 });
}

// PATCH /api/orders - Update order status (admin only)
export async function PATCH(request: Request) {
    const authError = await requireAdminSession();
    if (authError) return authError;

    try {
        const body = await request.json();
        const { id, status } = body;

        if (!id || !status) {
            return NextResponse.json({ error: "Missing ID or Status" }, { status: 400 });
        }

        // Whitelist valid statuses
        const VALID_STATUSES = ["PENDING", "COMPLETED", "CANCELLED"];
        if (!VALID_STATUSES.includes(status)) {
            return NextResponse.json({ error: "Invalid status value" }, { status: 400 });
        }

        let stockChanged = false;

        const result = await prisma.$transaction(async (tx) => {
            const currentOrder = await tx.order.findUnique({
                where: { id: parseInt(id) }
            });

            if (!currentOrder) {
                return null;
            }

            let parsedItems: { id?: number | string; quantity?: number | string }[] = [];
            try {
                parsedItems = currentOrder.items ? JSON.parse(currentOrder.items) : [];
            } catch {
                parsedItems = [];
            }

            let nextStockDeducted = currentOrder.stockDeducted;

            // Deduct stock when completing an order that wasn't already deducted (e.g. manual/WhatsApp orders)
            if (status === 'COMPLETED' && currentOrder.status !== 'COMPLETED' && !currentOrder.stockDeducted) {
                await deductOrderStock(tx, parsedItems);
                nextStockDeducted = true;
                stockChanged = true;
            } else if (status === 'CANCELLED' && currentOrder.status !== 'CANCELLED' && currentOrder.stockDeducted) {
                // Restore stock when cancelling a previously deducted order
                await restoreOrderStock(tx, parsedItems);
                nextStockDeducted = false;
                stockChanged = true;
            } else if (
                currentOrder.status === 'CANCELLED' &&
                status === 'PENDING' &&
                currentOrder.paymentStatus === 'PAID' &&
                !currentOrder.stockDeducted
            ) {
                // Re-deduct if a paid cancelled order is restored to PENDING
                await deductOrderStock(tx, parsedItems);
                nextStockDeducted = true;
                stockChanged = true;
            }

            return tx.order.update({
                where: { id: parseInt(id) },
                data: { status, stockDeducted: nextStockDeducted }
            });
        });

        if (!result) {
            return NextResponse.json({ error: "Order not found" }, { status: 404 });
        }

        if (stockChanged) {
            revalidatePath('/');
            revalidatePath('/products');
            revalidatePath('/company/admin/products');
        }

        return NextResponse.json(result);
    } catch (error) {
        console.error("API PATCH Order Error:", error);
        return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
    }
}
