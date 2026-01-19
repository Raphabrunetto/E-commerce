"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type CartItem = {
  productId: string;
  quantity: number;
};

const STORAGE_KEY = "jnstore_cart_v1";

function normalizeQuantity(value: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(50, Math.max(1, Math.round(value)));
}

function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.productId === "string")
      .map((item) => ({
        productId: item.productId,
        quantity: normalizeQuantity(Number(item.quantity)),
      }));
  } catch {
    return [];
  }
}

function writeCart(items: CartItem[]) {
  if (typeof window === "undefined") return;
  if (items.length === 0) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
  window.dispatchEvent(new Event("cart:updated"));
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    setItems(readCart());
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setItems(readCart());
      }
    };
    const handleUpdate = () => setItems(readCart());
    window.addEventListener("storage", handleStorage);
    window.addEventListener("cart:updated", handleUpdate);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("cart:updated", handleUpdate);
    };
  }, []);

  const updateCart = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    setItems((prev) => {
      const next = updater(prev);
      writeCart(next);
      return next;
    });
  }, []);

  const addItem = useCallback(
    (productId: string, quantity = 1) => {
      updateCart((prev) => {
        const next = [...prev];
        const index = next.findIndex((item) => item.productId === productId);
        if (index >= 0) {
          const updated = normalizeQuantity(next[index].quantity + quantity);
          next[index] = { ...next[index], quantity: updated };
        } else {
          next.push({ productId, quantity: normalizeQuantity(quantity) });
        }
        return next;
      });
    },
    [updateCart]
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      updateCart((prev) => {
        if (quantity <= 0) {
          return prev.filter((item) => item.productId !== productId);
        }
        return prev.map((item) =>
          item.productId === productId
            ? { ...item, quantity: normalizeQuantity(quantity) }
            : item
        );
      });
    },
    [updateCart]
  );

  const removeItem = useCallback(
    (productId: string) => {
      updateCart((prev) => prev.filter((item) => item.productId !== productId));
    },
    [updateCart]
  );

  const clearCart = useCallback(() => {
    updateCart(() => []);
  }, [updateCart]);

  const totalItems = useMemo(
    () => items.reduce((acc, item) => acc + item.quantity, 0),
    [items]
  );

  return {
    items,
    totalItems,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };
}
