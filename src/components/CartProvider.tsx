"use client";

import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { CartItem, CartUnavailableReason, Product } from "@/types";

export interface CartValidationSummary {
    valid: boolean;
    hasUnavailable: boolean;
    adjustedCount: number;
    items: CartItem[];
}

interface CartContextType {
    items: CartItem[];
    addToCart: (product: Product, quantity?: number) => void;
    removeFromCart: (productId: number) => void;
    updateQuantity: (productId: number, quantity: number) => void;
    clearCart: () => void;
    removeUnavailableItems: () => void;
    validateCart: () => Promise<CartValidationSummary>;
    isValidating: boolean;
    hasUnavailableItems: boolean;
    unavailableCount: number;
    totalItems: number;
    totalAmount: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<CartItem[]>([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isValidating, setIsValidating] = useState(false);
    const itemsRef = useRef<CartItem[]>(items);
    itemsRef.current = items;
    const hasInitialValidatedRef = useRef(false);

    // Load cart from localStorage on mount
    useEffect(() => {
        const savedCart = localStorage.getItem("timgift-cart");
        if (savedCart) {
            try {
                const parsed = JSON.parse(savedCart);
                if (Array.isArray(parsed)) {
                    const cleaned: CartItem[] = parsed
                        .filter((entry) => entry && entry.product && typeof entry.product.id === "number")
                        .map((entry) => ({
                            product: entry.product,
                            quantity: Math.max(1, parseInt(String(entry.quantity ?? 1), 10) || 1),
                        }));
                    itemsRef.current = cleaned;
                    setItems(cleaned);
                }
            } catch (e) {
                console.error("Failed to parse cart from localStorage", e);
            }
        }
        setIsLoaded(true);
    }, []);

    // Save cart to localStorage whenever it changes (strip transient validation flags)
    useEffect(() => {
        if (isLoaded) {
            const serializable = items.map(({ product, quantity }) => ({ product, quantity }));
            localStorage.setItem("timgift-cart", JSON.stringify(serializable));
        }
    }, [items, isLoaded]);

    const validateCart = useCallback(async (): Promise<CartValidationSummary> => {
        const current = itemsRef.current;
        if (current.length === 0) {
            return { valid: true, hasUnavailable: false, adjustedCount: 0, items: [] };
        }

        setIsValidating(true);
        try {
            const res = await fetch("/api/cart/validate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    items: current.map((i) => ({ id: i.product.id, quantity: i.quantity })),
                }),
            });

            if (!res.ok) {
                throw new Error(`Validation failed with status ${res.status}`);
            }

            const data = await res.json();
            const resultsById = new Map<
                number,
                {
                    id: number;
                    available: boolean;
                    unavailableReason: CartUnavailableReason | null;
                    maxQuantity: number | null;
                    adjustedQuantity: number;
                    product: Product | null;
                }
            >();

            if (Array.isArray(data?.results)) {
                for (const r of data.results) {
                    resultsById.set(r.id, r);
                }
            }

            let adjustedCount = 0;
            let hasUnavailable = false;

            const nextItems: CartItem[] = current.map((item) => {
                const result = resultsById.get(item.product.id);
                if (!result) return item;

                const freshProduct = result.product ?? item.product;
                const unavailableReason = result.unavailableReason ?? undefined;
                if (unavailableReason) {
                    hasUnavailable = true;
                    return {
                        product: freshProduct,
                        quantity: item.quantity,
                        unavailableReason,
                    };
                }

                if (result.available && result.adjustedQuantity < item.quantity) {
                    adjustedCount += 1;
                    return {
                        product: freshProduct,
                        quantity: Math.max(1, result.adjustedQuantity),
                        adjustedFromStock: result.maxQuantity ?? result.adjustedQuantity,
                    };
                }

                return {
                    product: freshProduct,
                    quantity: item.quantity,
                };
            });

            itemsRef.current = nextItems;
            setItems(nextItems);

            return {
                valid: !hasUnavailable,
                hasUnavailable,
                adjustedCount,
                items: nextItems,
            };
        } catch (error) {
            console.error("Failed to validate cart:", error);
            const fallbackUnavailable = itemsRef.current.some((i) => Boolean(i.unavailableReason));
            return {
                valid: false,
                hasUnavailable: fallbackUnavailable,
                adjustedCount: 0,
                items: itemsRef.current,
            };
        } finally {
            setIsValidating(false);
        }
    }, []);

    // Validate once after initial hydration and on window focus
    useEffect(() => {
        if (isLoaded && !hasInitialValidatedRef.current) {
            hasInitialValidatedRef.current = true;
            if (itemsRef.current.length > 0) {
                validateCart();
            }
        }
    }, [isLoaded, validateCart]);

    useEffect(() => {
        const handleFocus = () => {
            if (itemsRef.current.length > 0) {
                validateCart();
            }
        };
        window.addEventListener("focus", handleFocus);
        return () => window.removeEventListener("focus", handleFocus);
    }, [validateCart]);

    const addToCart = (product: Product, quantity: number = 1) => {
        if (product.isListed === false) return;
        if (product.status === "IN_STOCK" && product.stockQuantity <= 0) return;

        setItems((prevItems) => {
            const existingItem = prevItems.find((item) => item.product.id === product.id);
            const stockLimit = product.status === "IN_STOCK" ? product.stockQuantity : Infinity;

            if (existingItem) {
                const newQty = Math.min(existingItem.quantity + quantity, stockLimit);
                return prevItems.map((item) =>
                    item.product.id === product.id
                        ? { product, quantity: newQty }
                        : item
                );
            } else {
                const clampedQty = Math.min(quantity, stockLimit);
                return [...prevItems, { product, quantity: clampedQty }];
            }
        });
    };

    const removeFromCart = (productId: number) => {
        setItems((prevItems) => prevItems.filter((item) => item.product.id !== productId));
    };

    const removeUnavailableItems = () => {
        setItems((prevItems) => prevItems.filter((item) => !item.unavailableReason));
    };

    const updateQuantity = (productId: number, quantity: number) => {
        if (quantity <= 0) {
            removeFromCart(productId);
            return;
        }

        setItems((prevItems) =>
            prevItems.map((item) => {
                if (item.product.id !== productId) return item;
                if (item.unavailableReason) return item;
                if (item.product.status === "IN_STOCK" && item.product.stockQuantity <= 0) {
                    return item;
                }
                const stockLimit =
                    item.product.status === "IN_STOCK"
                        ? item.product.stockQuantity
                        : Infinity;
                return {
                    product: item.product,
                    quantity: Math.min(quantity, stockLimit),
                };
            })
        );
    };

    const clearCart = () => {
        setItems([]);
    };

    const unavailableCount = items.filter((i) => Boolean(i.unavailableReason)).length;
    const hasUnavailableItems = unavailableCount > 0;
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = items
        .filter((item) => !item.unavailableReason)
        .reduce((sum, item) => sum + item.product.price * item.quantity, 0);

    return (
        <CartContext.Provider
            value={{
                items,
                addToCart,
                removeFromCart,
                updateQuantity,
                clearCart,
                removeUnavailableItems,
                validateCart,
                isValidating,
                hasUnavailableItems,
                unavailableCount,
                totalItems,
                totalAmount,
            }}
        >
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const context = useContext(CartContext);
    if (context === undefined) {
        throw new Error("useCart must be used within a CartProvider");
    }
    return context;
}
