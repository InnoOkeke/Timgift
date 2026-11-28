"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useCart } from "./CartProvider";

interface MiniCartProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function MiniCart({ isOpen, onClose }: MiniCartProps) {
    const {
        items,
        removeFromCart,
        updateQuantity,
        totalAmount,
        hasUnavailableItems,
        unavailableCount,
        removeUnavailableItems,
        validateCart,
        isValidating,
    } = useCart();

    useEffect(() => {
        if (isOpen && items.length > 0) {
            validateCart();
        }
    }, [isOpen, validateCart]);

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div
                onClick={onClose}
                style={{
                    position: "fixed",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: "transparent",
                    zIndex: 99,
                }}
            />

            {/* Mini Cart Dropdown */}
            <div
                style={{
                    position: "absolute",
                    top: "calc(100% + 8px)",
                    right: 0,
                    width: "380px",
                    maxWidth: "calc(100vw - 32px)",
                    maxHeight: "520px",
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
                    zIndex: 100,
                    display: "flex",
                    flexDirection: "column",
                    animation: "slideDown 0.2s ease",
                }}
                className="minicart-dropdown"
            >
                {/* Header */}
                <div style={{
                    padding: "16px 20px",
                    borderBottom: "1px solid var(--border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                }}>
                    <h3 style={{
                        fontFamily: "var(--font-display)",
                        fontSize: "16px",
                        fontWeight: 700,
                        color: "var(--text)",
                        margin: 0,
                    }}>
                        Shopping Cart ({items.length})
                    </h3>
                    <button
                        onClick={onClose}
                        style={{
                            background: "none",
                            border: "none",
                            color: "var(--text-muted)",
                            cursor: "pointer",
                            padding: "4px",
                            display: "flex",
                            alignItems: "center",
                        }}
                        aria-label="Close cart"
                    >
                        <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Cart Items */}
                {items.length === 0 ? (
                    <div style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "40px 20px",
                        textAlign: "center",
                    }}>
                        <div style={{ fontSize: "48px", marginBottom: "16px" }}>🛒</div>
                        <p style={{
                            fontSize: "14px",
                            color: "var(--text-muted)",
                            margin: 0,
                        }}>
                            Your cart is empty
                        </p>
                    </div>
                ) : (
                    <>
                        {hasUnavailableItems && (
                            <div style={{
                                margin: "12px 12px 0",
                                padding: "10px 12px",
                                borderRadius: "8px",
                                backgroundColor: "rgba(239, 68, 68, 0.08)",
                                border: "1px solid rgba(239, 68, 68, 0.25)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "8px",
                            }}>
                                <span style={{ fontSize: "12px", fontWeight: 600, color: "#EF4444", lineHeight: 1.3 }}>
                                    {unavailableCount} unavailable item{unavailableCount > 1 ? "s" : ""} in cart
                                </span>
                                <button
                                    type="button"
                                    onClick={removeUnavailableItems}
                                    style={{
                                        padding: "4px 8px",
                                        borderRadius: "6px",
                                        backgroundColor: "#EF4444",
                                        color: "white",
                                        fontSize: "11px",
                                        fontWeight: 700,
                                        border: "none",
                                        cursor: "pointer",
                                        whiteSpace: "nowrap",
                                    }}
                                >
                                    Remove unavailable
                                </button>
                            </div>
                        )}

                        <div style={{
                            flex: 1,
                            overflowY: "auto",
                            padding: "12px",
                        }}>
                            {items.map((item) => {
                                const isUnavailable = Boolean(item.unavailableReason);
                                const unavailableLabel = item.unavailableReason === "OUT_OF_STOCK"
                                    ? "Out of Stock"
                                    : "No Longer Available";
                                const isAtStockLimit =
                                    item.product.status === "IN_STOCK" &&
                                    item.quantity >= item.product.stockQuantity;

                                return (
                                <div
                                    key={item.product.id}
                                    style={{
                                        display: "flex",
                                        gap: "12px",
                                        padding: "12px",
                                        borderRadius: "8px",
                                        backgroundColor: "var(--bg-secondary)",
                                        border: isUnavailable ? "1px solid rgba(239, 68, 68, 0.35)" : "1px solid transparent",
                                        marginBottom: "8px",
                                    }}
                                >
                                    {/* Product Image */}
                                    <div style={{
                                        width: "60px",
                                        height: "60px",
                                        borderRadius: "6px",
                                        overflow: "hidden",
                                        flexShrink: 0,
                                        backgroundColor: "#f8f8f8",
                                        opacity: isUnavailable ? 0.55 : 1,
                                        filter: isUnavailable ? "grayscale(0.6)" : "none",
                                    }}>
                                        {item.product.media && item.product.media.length > 0 ? (
                                            <img
                                                src={typeof item.product.media[0] === 'string' ? item.product.media[0] : item.product.media[0]?.url || 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&h=400&fit=crop'}
                                                alt={item.product.name}
                                                style={{
                                                    width: "100%",
                                                    height: "100%",
                                                    objectFit: "contain",
                                                    padding: "4px",
                                                    backgroundColor: "#f8f8f8",
                                                }}
                                                onError={(e) => {
                                                    (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&h=400&fit=crop";
                                                }}
                                            />
                                        ) : (
                                            <div style={{
                                                width: "100%",
                                                height: "100%",
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                color: "var(--text-muted)",
                                                fontSize: "24px",
                                            }}>
                                                📦
                                            </div>
                                        )}
                                    </div>

                                    {/* Product Info */}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <h4 style={{
                                            fontSize: "13px",
                                            fontWeight: 600,
                                            color: isUnavailable ? "var(--text-muted)" : "var(--text)",
                                            margin: "0 0 4px 0",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                            whiteSpace: "nowrap",
                                        }}>
                                            {item.product.name}
                                        </h4>
                                        <div style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px",
                                            flexWrap: "wrap",
                                            marginBottom: "8px",
                                        }}>
                                            <span style={{
                                                fontSize: "14px",
                                                fontWeight: 700,
                                                color: isUnavailable ? "var(--text-muted)" : "var(--primary)",
                                                textDecoration: isUnavailable ? "line-through" : "none",
                                            }}>
                                                ₦{item.product.price.toLocaleString()}
                                            </span>
                                            {isUnavailable && (
                                                <span style={{
                                                    padding: "2px 7px",
                                                    borderRadius: "9999px",
                                                    fontSize: "10px",
                                                    fontWeight: 700,
                                                    backgroundColor: "rgba(239, 68, 68, 0.12)",
                                                    color: "#EF4444",
                                                    border: "1px solid rgba(239, 68, 68, 0.25)",
                                                }}>
                                                    {unavailableLabel}
                                                </span>
                                            )}
                                        </div>

                                        {!isUnavailable && item.adjustedFromStock && (
                                            <p style={{
                                                fontSize: "11px",
                                                fontWeight: 600,
                                                color: "#D97706",
                                                margin: "0 0 6px 0",
                                            }}>
                                                Adjusted to max available ({item.product.stockQuantity})
                                            </p>
                                        )}

                                        {/* Quantity Controls or Remove */}
                                        {isUnavailable ? (
                                            <button
                                                type="button"
                                                onClick={() => removeFromCart(item.product.id)}
                                                style={{
                                                    padding: "5px 10px",
                                                    borderRadius: "6px",
                                                    border: "1px solid rgba(239, 68, 68, 0.3)",
                                                    backgroundColor: "rgba(239, 68, 68, 0.1)",
                                                    color: "#EF4444",
                                                    fontSize: "11px",
                                                    fontWeight: 700,
                                                    cursor: "pointer",
                                                }}
                                            >
                                                Remove from Cart
                                            </button>
                                        ) : (
                                        <div style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px",
                                        }}>
                                            <button
                                                onClick={() => {
                                                    if (item.quantity > 1) {
                                                        updateQuantity(item.product.id, item.quantity - 1);
                                                    } else {
                                                        removeFromCart(item.product.id);
                                                    }
                                                }}
                                                style={{
                                                    width: "24px",
                                                    height: "24px",
                                                    borderRadius: "4px",
                                                    border: "1px solid var(--border)",
                                                    backgroundColor: "var(--bg)",
                                                    color: "var(--text)",
                                                    cursor: "pointer",
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    fontSize: "14px",
                                                    fontWeight: 600,
                                                }}
                                            >
                                                −
                                            </button>
                                            <span style={{
                                                fontSize: "13px",
                                                fontWeight: 600,
                                                color: "var(--text)",
                                                minWidth: "20px",
                                                textAlign: "center",
                                            }}>
                                                {item.quantity}
                                            </span>
                                            <button
                                                onClick={() => !isAtStockLimit && updateQuantity(item.product.id, item.quantity + 1)}
                                                disabled={isAtStockLimit}
                                                title={isAtStockLimit ? `Max available (${item.product.stockQuantity})` : "Add one more"}
                                                style={{
                                                    width: "24px",
                                                    height: "24px",
                                                    borderRadius: "4px",
                                                    border: "1px solid var(--border)",
                                                    backgroundColor: "var(--bg)",
                                                    color: isAtStockLimit ? "var(--text-muted)" : "var(--text)",
                                                    cursor: isAtStockLimit ? "not-allowed" : "pointer",
                                                    opacity: isAtStockLimit ? 0.45 : 1,
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    fontSize: "14px",
                                                    fontWeight: 600,
                                                }}
                                            >
                                                +
                                            </button>
                                            <button
                                                onClick={() => removeFromCart(item.product.id)}
                                                style={{
                                                    marginLeft: "auto",
                                                    background: "none",
                                                    border: "none",
                                                    color: "var(--text-muted)",
                                                    cursor: "pointer",
                                                    padding: "4px",
                                                    display: "flex",
                                                    alignItems: "center",
                                                }}
                                                aria-label="Remove item"
                                            >
                                                <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        </div>
                                        )}
                                    </div>
                                </div>
                                );
                            })}
                        </div>

                        {/* Footer */}
                        <div style={{
                            padding: "16px 20px",
                            borderTop: "1px solid var(--border)",
                        }}>
                            <div style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                marginBottom: "12px",
                            }}>
                                <span style={{
                                    fontSize: "14px",
                                    fontWeight: 600,
                                    color: "var(--text-secondary)",
                                }}>
                                    Subtotal:
                                </span>
                                <span style={{
                                    fontSize: "18px",
                                    fontWeight: 700,
                                    color: "var(--text)",
                                }}>
                                    ₦{totalAmount.toLocaleString()}
                                </span>
                            </div>
                            {hasUnavailableItems || items.every((i) => Boolean(i.unavailableReason)) ? (
                                <button
                                    type="button"
                                    disabled
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "8px",
                                        width: "100%",
                                        padding: "12px",
                                        borderRadius: "8px",
                                        backgroundColor: "var(--border)",
                                        color: "var(--text-muted)",
                                        fontWeight: 700,
                                        fontSize: "13px",
                                        border: "none",
                                        cursor: "not-allowed",
                                    }}
                                >
                                    {isValidating ? "Checking availability..." : "Remove unavailable items to checkout"}
                                </button>
                            ) : (
                                <Link
                                    href="/checkout"
                                    onClick={onClose}
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: "8px",
                                        width: "100%",
                                        padding: "12px",
                                        borderRadius: "8px",
                                        backgroundColor: "var(--primary)",
                                        color: "white",
                                        fontWeight: 700,
                                        fontSize: "14px",
                                        textDecoration: "none",
                                        transition: "background 0.15s",
                                    }}
                                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--primary-hover)")}
                                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "var(--primary)")}
                                >
                                    Proceed to Checkout
                                    <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                                    </svg>
                                </Link>
                            )}
                        </div>
                    </>
                )}

                <style>{`
                    @keyframes slideDown {
                        from { opacity: 0; transform: translateY(-10px); }
                        to   { opacity: 1; transform: translateY(0); }
                    }

                    /* On mobile: detach from parent and pin to viewport */
                    @media (max-width: 767px) {
                        .minicart-dropdown {
                            position: fixed !important;
                            top: 68px !important;
                            left: 12px !important;
                            right: 12px !important;
                            width: auto !important;
                            max-width: none !important;
                            max-height: calc(100vh - 88px) !important;
                            border-radius: 16px !important;
                        }
                    }
                `}</style>
            </div>
        </>
    );
}
