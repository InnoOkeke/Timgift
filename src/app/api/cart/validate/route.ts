import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { normaliseCategory } from "@/lib/data";
import type { CartUnavailableReason, Product } from "@/types";

interface RequestedItem {
    id: number | string;
    quantity?: number | string;
}

export interface CartValidationResultItem {
    id: number;
    available: boolean;
    unavailableReason: CartUnavailableReason | null;
    maxQuantity: number | null;
    adjustedQuantity: number;
    product: Product | null;
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const rawItems: unknown = body?.items;

        if (!Array.isArray(rawItems)) {
            return NextResponse.json({ error: "Invalid items payload" }, { status: 400 });
        }

        const items = (rawItems as RequestedItem[]).slice(0, 50);
        if (items.length === 0) {
            return NextResponse.json(
                { results: [], hasUnavailable: false, hasAdjustments: false },
                { headers: { "Cache-Control": "no-store" } }
            );
        }

        const parsedIds = items
            .map((item) => parseInt(String(item?.id), 10))
            .filter((id) => !isNaN(id));
        const uniqueIds = Array.from(new Set(parsedIds));

        const dbProducts = uniqueIds.length > 0
            ? await prisma.product.findMany({ where: { id: { in: uniqueIds } } })
            : [];

        const productMap = new Map(dbProducts.map((p) => [p.id, p]));

        let hasUnavailable = false;
        let hasAdjustments = false;

        const results: CartValidationResultItem[] = [];

        for (const item of items) {
            const productId = parseInt(String(item?.id), 10);
            if (isNaN(productId)) continue;

            const requestedQty = Math.max(1, parseInt(String(item?.quantity ?? 1), 10) || 1);
            const product = productMap.get(productId);

            if (!product) {
                hasUnavailable = true;
                results.push({
                    id: productId,
                    available: false,
                    unavailableReason: "DELETED",
                    maxQuantity: 0,
                    adjustedQuantity: 0,
                    product: null,
                });
                continue;
            }

            const formattedProduct: Product = {
                id: product.id,
                name: product.name,
                slug: product.slug,
                description: product.description,
                price: product.price,
                category: normaliseCategory(product.category),
                status: product.status === "PRE_ORDER" ? "PRE_ORDER" : "IN_STOCK",
                media: product.media ? JSON.parse(product.media) : [],
                stockQuantity: product.stockQuantity,
                featured: product.featured,
                limitedTimeDeal: product.limitedTimeDeal,
                isListed: product.isListed,
            };

            if (!product.isListed) {
                hasUnavailable = true;
                results.push({
                    id: productId,
                    available: false,
                    unavailableReason: "UNLISTED",
                    maxQuantity: 0,
                    adjustedQuantity: 0,
                    product: formattedProduct,
                });
                continue;
            }

            if (product.status === "IN_STOCK" && product.stockQuantity <= 0) {
                hasUnavailable = true;
                results.push({
                    id: productId,
                    available: false,
                    unavailableReason: "OUT_OF_STOCK",
                    maxQuantity: 0,
                    adjustedQuantity: 0,
                    product: formattedProduct,
                });
                continue;
            }

            if (product.status === "PRE_ORDER") {
                results.push({
                    id: productId,
                    available: true,
                    unavailableReason: null,
                    maxQuantity: null,
                    adjustedQuantity: requestedQty,
                    product: formattedProduct,
                });
                continue;
            }

            const adjustedQuantity = Math.min(requestedQty, product.stockQuantity);
            if (adjustedQuantity < requestedQty) {
                hasAdjustments = true;
            }

            results.push({
                id: productId,
                available: true,
                unavailableReason: null,
                maxQuantity: product.stockQuantity,
                adjustedQuantity,
                product: formattedProduct,
            });
        }

        return NextResponse.json(
            { results, hasUnavailable, hasAdjustments },
            { headers: { "Cache-Control": "no-store" } }
        );
    } catch (error) {
        console.error("Cart Validate Error:", error);
        return NextResponse.json({ error: "Failed to validate cart" }, { status: 500 });
    }
}
